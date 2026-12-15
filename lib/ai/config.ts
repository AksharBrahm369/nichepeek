export type AiProvider = "gemini" | "anthropic";

export interface AiConfig {
  provider: AiProvider;
  apiKey: string;
  apiKeys?: string[];
  model: string;
  fallbackModel?: string;
  baseUrl: string;
}

export function getConfiguredAiConfigs(): AiConfig[] {
  const primary = getAiConfig();
  const alternateProvider = primary?.provider === "gemini" ? "anthropic" : "gemini";
  const previous = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = alternateProvider;
  const alternate = getAiConfig();
  if (previous === undefined) delete process.env.AI_PROVIDER;
  else process.env.AI_PROVIDER = previous;
  return [primary, alternate].filter((config): config is AiConfig => Boolean(config));
}

/** Reads AI settings from the environment. Server only. */
export function getAiConfig(): AiConfig | null {
  const provider = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();

  if (provider === "anthropic") {
    const apiKeys = readKeys(process.env.ANTHROPIC_API_KEYS, process.env.ANTHROPIC_API_KEY);
    const apiKey = apiKeys[0];
    if (!apiKey) return null;
    return {
      provider,
      apiKey,
      apiKeys,
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      baseUrl: process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com",
    };
  }

  const apiKeys = readKeys(process.env.GEMINI_API_KEYS, process.env.GEMINI_API_KEY);
  const apiKey = apiKeys[0];
  if (!apiKey) return null;
  return {
    provider: "gemini",
    apiKey,
    apiKeys,
    model: process.env.GEMINI_MODEL || "gemini-3-flash-preview",
    fallbackModel: process.env.GEMINI_FALLBACK_MODEL || "gemini-3.1-flash-lite,gemini-3.6-flash",
    baseUrl: process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com",
  };
}

function readKeys(list: string | undefined, legacy: string | undefined): string[] {
  return [...new Set((list || legacy || "").split(/[\s,;]+/).map((key) => key.trim()).filter(Boolean))];
}
