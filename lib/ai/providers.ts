import type { AiConfig } from "./config";
import { createAnalysisRequestSignal, getAnalysisSignal } from "./deadline";

// Keep one provider request from consuming the whole report deadline. The
// pipeline has fallbacks for discovery and can rotate to another configured key.
const AI_TIMEOUT_MS = 25_000;
const AI_RETRY_DELAYS_MS = [1_500];
// A key that just returned 429 is skipped for this long, so quota is not wasted on it.
const KEY_COOLDOWN_MS = 60_000;
const cooldowns = new Map<string, number>();

// A process-local round-robin cursor prevents every request in a scan from
// starting on the first configured key. The cursor is only an optimisation;
// requests still fail safely when every key is exhausted.
const keyCursors = new Map<string, number>();

export class AiOutputTruncatedError extends Error {
  constructor(provider: string) {
    super(`${provider} reached its output limit before completing the JSON response`);
    this.name = "AiOutputTruncatedError";
  }
}

export interface AiRequest {
  system: string;
  prompt: string;
  maxTokens: number;
  model?: string;
}

export async function callProvider(config: AiConfig, request: AiRequest): Promise<string> {
  return config.provider === "anthropic"
    ? callAnthropic(config, request)
    : callGemini(config, request);
}

async function callGemini(config: AiConfig, request: AiRequest): Promise<string> {
  const models = [request.model ?? config.model, ...(config.fallbackModel ?? "").split(/[\s,;]+/)].filter(
    (model, index, all): model is string => Boolean(model) && all.indexOf(model) === index,
  );
  let response: Response | undefined;
  let lastRateLimited: Response | undefined;
  for (const apiKey of rotatedKeys(config)) {
    for (const model of models) {
      // Quota is per key and per model: skip pairs that just returned 429.
      if ((cooldowns.get(`${apiKey}|${model}`) ?? 0) > Date.now()) continue;
      const url = `${config.baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      try {
        response = await fetchWithRetry(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: request.system }] },
            contents: [{ role: "user", parts: [{ text: request.prompt }] }],
            generationConfig: { responseMimeType: "application/json", maxOutputTokens: request.maxTokens },
          }),
        });
      } catch (error) {
        if (getAnalysisSignal()?.aborted) throw error;
        console.warn(`[ai] ${model} did not answer in time; trying the next option`);
        continue;
      }
      if (response.ok) break;
      if (response.status === 429 || isTransientStatus(response.status)) {
        cooldowns.set(`${apiKey}|${model}`, Date.now() + KEY_COOLDOWN_MS);
        lastRateLimited = response;
        console.warn(`[ai] ${model} returned ${response.status}; trying the next key/model`);
        continue;
      }
      throw new Error(await describeHttpError("Gemini", response));
    }
    if (response?.ok) break;
  }

  if (!response?.ok) {
    throw new Error(await describeHttpError("Gemini", lastRateLimited ?? response));
  }

  const data = (await response.json()) as {
    candidates?: {
      finishReason?: string;
      content?: { parts?: { text?: string; thought?: boolean }[] };
    }[];
  };
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === "MAX_TOKENS") throw new AiOutputTruncatedError("Gemini");
  const parts = candidate?.content?.parts ?? [];
  const text = parts
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  if (!text) throw new Error("Gemini returned an empty response");
  return text;
}

/** Retries temporary provider overload/rate-limit failures, but not bad requests or auth errors. */
async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const signal = createAnalysisRequestSignal(AI_TIMEOUT_MS);
      const response = await fetch(url, { ...init, signal });
      // A second key can often serve immediately; do not burn several minutes
      // retrying a key that the provider has already quota-blocked.
      if (!isTransientStatus(response.status) || attempt >= AI_RETRY_DELAYS_MS.length) return response;

      await response.body?.cancel();
      const delay = retryDelay(response, AI_RETRY_DELAYS_MS[attempt]);
      console.warn(`[ai] transient provider error ${response.status}; retrying in ${delay}ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    } catch (error) {
      const deadline = getAnalysisSignal();
      if (deadline?.aborted) throw deadline.reason;
      if (attempt >= AI_RETRY_DELAYS_MS.length) throw error;
      const delay = AI_RETRY_DELAYS_MS[attempt];
      console.warn(`[ai] transient provider network error; retrying in ${delay}ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

function isTransientStatus(status: number): boolean {
  return status === 408 || status === 500 || status === 502 || status === 503 || status === 504;
}

function retryDelay(response: Response, fallback: number): number {
  const header = response.headers.get("retry-after");
  if (!header) return fallback + Math.floor(Math.random() * 500);
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000) + Math.floor(Math.random() * 500);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) + Math.floor(Math.random() * 500) : fallback;
}

async function callAnthropic(config: AiConfig, request: AiRequest): Promise<string> {
  let response: Response | undefined;
  for (const apiKey of rotatedKeys(config)) {
    response = await fetchWithRetry(`${config.baseUrl}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: request.maxTokens,
      system: request.system,
      messages: [{ role: "user", content: request.prompt }],
    }),
    signal: createAnalysisRequestSignal(AI_TIMEOUT_MS),
    });
    if (response.ok) break;
    if (response.status !== 429) break;
    cooldowns.set(apiKey, Date.now() + KEY_COOLDOWN_MS);
    console.warn(`[ai] key is rate limited; rotating to the next configured key`);
  }

  if (!response?.ok) throw new Error(await describeHttpError("Anthropic", response));

  const data = (await response.json()) as {
    stop_reason?: string;
    content?: { type: string; text?: string }[];
  };
  if (data.stop_reason === "max_tokens") throw new AiOutputTruncatedError("Anthropic");
  const text = (data.content ?? [])
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("");
  if (!text) throw new Error("Anthropic returned an empty response");
  return text;
}

function configuredKeys(config: AiConfig): string[] {
  return config.apiKeys?.length ? config.apiKeys : [config.apiKey];
}

function rotatedKeys(config: AiConfig): string[] {
  const all = configuredKeys(config);
  const now = Date.now();
  const live = all.filter((key) => (cooldowns.get(key) ?? 0) <= now);
  const keys = live.length ? live : all;
  if (keys.length < 2) return keys;
  const cursorKey = `${config.provider}:${config.baseUrl}`;
  const start = keyCursors.get(cursorKey) ?? 0;
  keyCursors.set(cursorKey, (start + 1) % keys.length);
  return keys.slice(start).concat(keys.slice(0, start));
}

async function describeHttpError(provider: string, response: Response | undefined): Promise<string> {
  if (!response) return `${provider} request failed: all configured API keys were rate limited.`;
  const body = await response.text().catch(() => "");
  // Keep the message short and never echo request headers (they contain the key).
  const retryDelay = body.match(/"retryDelay"\s*:\s*"(\d+)s"/)?.[1];
  const retryHint = retryDelay ? ` Retry after ${retryDelay} seconds.` : "";
  return `${provider} request failed (${response.status}): ${body.slice(0, 300)}${retryHint}`;
}
