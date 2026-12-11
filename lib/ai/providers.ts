import type { AiConfig } from "./config";

const AI_TIMEOUT_MS = 120_000;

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
  const url = `${config.baseUrl}/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: request.system }] },
      contents: [{ role: "user", parts: [{ text: request.prompt }] }],
      generationConfig: { responseMimeType: "application/json", maxOutputTokens: request.maxTokens },
    }),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(await describeHttpError("Gemini", response));

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  if (!text) throw new Error("Gemini returned an empty response");
  return text;
}

async function callAnthropic(config: AiConfig, request: AiRequest): Promise<string> {
  const response = await fetch(`${config.baseUrl}/v1/messages`, {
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
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(await describeHttpError("Anthropic", response));

  const data = (await response.json()) as { content?: { type: string; text?: string }[] };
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
  return `${provider} request failed (${response.status}): ${body.slice(0, 300)}`;
}
