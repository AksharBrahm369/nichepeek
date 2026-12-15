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

    await vi.advanceTimersByTimeAsync(2_500);
    await expect(result).resolves.toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("round-robins configured keys between requests", async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    vi.stubGlobal("fetch", fetchMock);
    const config = {
      provider: "gemini" as const,
      apiKey: "key-a",
      apiKeys: ["key-a", "key-b"],
      model: "test-model",
      baseUrl: "https://round-robin.test",
    };
    const request = { system: "Return JSON", prompt: "Return an object", maxTokens: 100 };

    await callProvider(config, request);
    await callProvider(config, request);

    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({ "x-goog-api-key": "key-a" });
    expect(fetchMock.mock.calls[1][1]?.headers).toMatchObject({ "x-goog-api-key": "key-b" });
  });
});
