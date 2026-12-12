export type AiProvider = "gemini" | "anthropic";

export interface AiConfig {
  provider: AiProvider;
  apiKey: string;
  model: string;
  fallbackModel?: string;
  baseUrl: string;
}

/** Reads AI settings from the environment. Server only. */
export function getAiConfig(): AiConfig | null {
  const provider = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();

  if (provider === "anthropic") {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return null;
    return {
      provider,
      apiKey,
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      baseUrl: process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com",
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return {
    provider: "gemini",
    apiKey,
    model: process.env.GEMINI_MODEL || "gemini-flash-latest",
    fallbackModel: process.env.GEMINI_FALLBACK_MODEL || "gemini-3.8-flash",
    baseUrl: process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com",
  };
}
