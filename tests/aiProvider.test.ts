import { afterEach, describe, expect, it, vi } from "vitest";
import { callProvider } from "@/lib/ai/providers";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("AI provider network retries", () => {
  it("retries a transient Anthropic network failure", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError("network error"))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        content: [{ type: "text", text: '{"ok":true}' }],
      })));
    vi.stubGlobal("fetch", fetchMock);

    const result = callProvider({
      provider: "anthropic",
      apiKey: "test-key",
      model: "test-model",
      baseUrl: "https://example.test",
    }, {
      system: "Return JSON",
      prompt: "Return an object",
      maxTokens: 100,
    });

    await vi.advanceTimersByTimeAsync(1_000);
    await expect(result).resolves.toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
