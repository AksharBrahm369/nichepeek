import type { AiConfig } from "./config";
import { createAnalysisRequestSignal, getAnalysisSignal } from "./deadline";

const AI_TIMEOUT_MS = 120_000;
const AI_RETRY_DELAYS_MS = [1_000, 2_000, 4_000];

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
}

export async function callProvider(config: AiConfig, request: AiRequest): Promise<string> {
  return config.provider === "anthropic"
    ? callAnthropic(config, request)
    : callGemini(config, request);
}

async function callGemini(config: AiConfig, request: AiRequest): Promise<string> {
  const models = [config.model, config.fallbackModel].filter(
    (model, index, all): model is string => Boolean(model) && all.indexOf(model) === index,
  );
  let response: Response | undefined;

  for (const model of models) {
    const url = `${config.baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    response = await fetchWithRetry(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: request.system }] },
        contents: [{ role: "user", parts: [{ text: request.prompt }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: request.maxTokens },
      }),
    });

    if (response.ok) break;
    if (!isTransientStatus(response.status) || model === models.at(-1)) {
      throw new Error(await describeHttpError("Gemini", response));
    }
    console.warn(`[ai] ${model} is temporarily unavailable; trying fallback model`);
  }

  if (!response?.ok) throw new Error("Gemini did not return a successful response");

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
      const deadline = getAnalysisSignal();
      const signal = createAnalysisRequestSignal(AI_TIMEOUT_MS);
      const response = await fetch(url, { ...init, signal });
      if (!isTransientStatus(response.status) || attempt >= AI_RETRY_DELAYS_MS.length) return response;

      await response.body?.cancel();
      const delay = AI_RETRY_DELAYS_MS[attempt];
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
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

async function callAnthropic(config: AiConfig, request: AiRequest): Promise<string> {
  const response = await fetchWithRetry(`${config.baseUrl}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.apiKey,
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

  if (!response.ok) throw new Error(await describeHttpError("Anthropic", response));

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

async function describeHttpError(provider: string, response: Response): Promise<string> {
  const body = await response.text().catch(() => "");
  // Keep the message short and never echo request headers (they contain the key).
  const retryDelay = body.match(/"retryDelay"\s*:\s*"(\d+)s"/)?.[1];
  const retryHint = retryDelay ? ` Retry after ${retryDelay} seconds.` : "";
  return `${provider} request failed (${response.status}): ${body.slice(0, 300)}${retryHint}`;
}
