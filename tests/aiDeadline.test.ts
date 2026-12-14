import { describe, expect, it } from "vitest";
import { getAnalysisSignal, withAnalysisDeadline } from "@/lib/ai/deadline";

describe("analysis deadline", () => {
  it("aborts provider work when the shared deadline expires", async () => {
    let signal: AbortSignal | undefined;

    await expect(withAnalysisDeadline(5, async () => {
      signal = getAnalysisSignal();
      await new Promise((resolve) => setTimeout(resolve, 50));
    })).rejects.toThrow("Analysis deadline exceeded");

    expect(signal?.aborted).toBe(true);
    expect(signal?.reason).toEqual(new Error("Analysis deadline exceeded"));
  });
});
