import type { z } from "zod";
import { getAiConfig } from "./config";
import { callProvider } from "./providers";
import { parseJsonText } from "@/lib/utils/json";

export interface GenerateJsonOptions<T extends z.ZodTypeAny> {
  /** Short name used in logs, e.g. "plan" or "teardown". */
  task: string;
  system: string;
  prompt: string;
  schema: T;
  maxTokens?: number;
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

  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = Date.now();
    const text = await callProvider(config, {
      system,
      prompt,
      maxTokens: options.maxTokens ?? 8000,
    });
    console.info(
      `[ai] task=${options.task} provider=${config.provider} model=${config.model} attempt=${attempt} ms=${Date.now() - started}`,
    );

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

    prompt = `${options.prompt}\n\nYour previous answer was rejected: ${lastError}\nReturn corrected JSON that follows the format exactly.`;
  }

  throw new Error(`AI output for "${options.task}" did not match the expected format: ${lastError}`);
}

export function describeAiProvider(): { provider: string; model: string } | null {
  const config = getAiConfig();
  return config ? { provider: config.provider, model: config.model } : null;
}
