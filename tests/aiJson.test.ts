import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateJson } from "@/lib/ai";

const originalProvider = process.env.AI_PROVIDER;
const originalGeminiKey = process.env.GEMINI_API_KEY;

beforeEach(() => {
  process.env.AI_PROVIDER = "gemini";
  process.env.GEMINI_API_KEY = "test-key";
});

afterEach(() => {
  if (originalProvider === undefined) delete process.env.AI_PROVIDER;
  else process.env.AI_PROVIDER = originalProvider;
  if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalGeminiKey;
  vi.unstubAllGlobals();
});

describe("generateJson retry", () => {
  it("retries malformed JSON with the configured larger output budget", async () => {
    const outputLimits: number[] = [];
    let attempt = 0;
    vi.stubGlobal("fetch", vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      attempt += 1;
      const request = JSON.parse(String(init?.body)) as { generationConfig: { maxOutputTokens: number } };
      outputLimits.push(request.generationConfig.maxOutputTokens);
      const text = attempt === 1 ? '{"items":["first" "second"]}' : '{"items":["first"]}';
      return new Response(JSON.stringify({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }],
      }), { headers: { "Content-Type": "application/json" } });
    }));

    await expect(generateJson({
      task: "test",
      system: "Return an object",
      prompt: "Return items",
      schema: z.object({ items: z.array(z.string()) }),
      maxTokens: 100,
      retryMaxTokens: 8000,
    })).resolves.toEqual({ items: ["first"] });
    expect(outputLimits).toEqual([100, 8000]);
  });

  it("retries when Gemini reports that its JSON was truncated at the token limit", async () => {
    let attempt = 0;
    vi.stubGlobal("fetch", vi.fn(async () => {
      attempt += 1;
      const text = attempt === 1 ? '{"items":[' : '{"items":["complete"]}';
      return new Response(JSON.stringify({
        candidates: [{
          finishReason: attempt === 1 ? "MAX_TOKENS" : "STOP",
          content: { parts: [{ text }] },
        }],
      }), { headers: { "Content-Type": "application/json" } });
    }));

    await expect(generateJson({
      task: "test",
      system: "Return an object",
      prompt: "Return items",
      schema: z.object({ items: z.array(z.string()) }),
      maxTokens: 100,
      retryMaxTokens: 8000,
    })).resolves.toEqual({ items: ["complete"] });
    expect(attempt).toBe(2);
  });
});
