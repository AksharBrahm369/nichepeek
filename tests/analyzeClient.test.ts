import { afterEach, describe, expect, it, vi } from "vitest";
import { requestAnalysis } from "@/lib/analyzeClient";

afterEach(() => vi.unstubAllGlobals());

describe("requestAnalysis queue client", () => {
  it("returns the queued report id without waiting for analysis", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ reportId: "queued-id" }, { status: 202 })));
    await expect(requestAnalysis({} as never)).resolves.toEqual({ reportId: "queued-id" });
  });

  it("surfaces queue errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "No credits" }, { status: 402 })));
    await expect(requestAnalysis({} as never)).rejects.toThrow("No credits");
  });
});
