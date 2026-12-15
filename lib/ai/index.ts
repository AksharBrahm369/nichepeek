import type { z } from "zod";
import { getAiConfig, getConfiguredAiConfigs } from "./config";
import { AiOutputTruncatedError, callProvider } from "./providers";
import { parseJsonText } from "@/lib/utils/json";

let activeCalls = 0;
const waiters: (() => void)[] = [];
async function acquireAiSlot(): Promise<() => void> {
  if (activeCalls >= 2) await new Promise<void>((resolve) => waiters.push(resolve));
  activeCalls++;
  return () => { activeCalls--; waiters.shift()?.(); };
}

export interface GenerateJsonOptions<T extends z.ZodTypeAny> {
  /** Short name used in logs, e.g. "plan" or "teardown". */
  task: string;
  system: string;
  prompt: string;
  schema: T;
  maxTokens?: number;
  retryMaxTokens?: number;
  model?: string;
}

/**
 * The only entry point for AI calls. Returns JSON that has passed the schema,
 * retrying once with the validation error if the first answer does not fit.
 */
export async function generateJson<T extends z.ZodTypeAny>(
  options: GenerateJsonOptions<T>,
): Promise<z.infer<T>> {
  const config = getAiConfig();
  if (!config) throw new Error("No AI provider is configured");

  const system = `${options.system}\n\nReply with one JSON object only. No markdown, no commentary.`;
  let prompt = options.prompt;
  let lastError = "";
  const maxTokens = options.maxTokens ?? 8000;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = Date.now();
    let text: string;
    try {
      const release = await acquireAiSlot();
      const started = Date.now();
      try {
        const request = { system, prompt, model: options.model, maxTokens: attempt === 1 ? maxTokens : options.retryMaxTokens ?? maxTokens };
        let lastError: unknown;
        for (const provider of getConfiguredAiConfigs()) {
          try {
            text = await callProvider(provider, request);
            console.info(`[ai] task=${options.task} provider=${provider.provider} ms=${Date.now() - started}`);
            lastError = undefined;
            break;
          } catch (error) {
            lastError = error;
            console.warn(`[ai] task=${options.task} provider=${provider.provider} failed; trying next provider`);
          }
        }
        if (!text!) throw lastError ?? new Error("No AI provider responded");
      } finally { release(); }
    } catch (error) {
      if (!(error instanceof AiOutputTruncatedError)) throw error;
      lastError = error.message;
      prompt = retryPrompt(options.prompt, lastError);
      continue;
    }
    try {
      const result = options.schema.safeParse(parseJsonText(text));
      if (result.success) return result.data;
      lastError = result.error.issues
        .slice(0, 8)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ");
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Invalid JSON";
    }

    prompt = retryPrompt(options.prompt, lastError);
  }

  throw new Error(`AI output for "${options.task}" did not match the expected format: ${lastError}`);
}

function retryPrompt(prompt: string, error: string): string {
  return `${prompt}\n\nYour previous answer was incomplete or invalid: ${error}\nReturn the complete corrected JSON object. Keep it compact, use valid JSON syntax, and do not include markdown or commentary.`;
}

export function describeAiProvider(): { provider: string; model: string } | null {
  const config = getAiConfig();
  return config ? { provider: config.provider, model: config.model } : null;
}
