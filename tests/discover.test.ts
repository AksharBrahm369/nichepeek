import { describe, expect, it, vi } from "vitest";
import { runDiscovery } from "@/lib/analysis/discover";
import { SearchClient } from "@/lib/search";
import type { SearchResult } from "@/lib/search";

const result = (url: string): SearchResult => ({ title: url, url, content: "Search result" });

describe("runDiscovery", () => {
  it("merges search batches in query order and removes duplicate URLs", async () => {
    const search = new SearchClient();
    const searchSpy = vi.spyOn(search, "search")
      .mockResolvedValueOnce([result("https://one.example"), result("https://two.example")])
      .mockResolvedValueOnce([result("https://two.example"), result("https://three.example")]);

    const results = await runDiscovery(search, { queries: ["first query", "second query"], country: "in" });

    expect(results.map(({ url }) => url)).toEqual([
      "https://one.example",
      "https://two.example",
      "https://three.example",
    ]);
    expect(searchSpy).toHaveBeenNthCalledWith(1, "first query", { country: "in", num: 8, broad: false });
    expect(searchSpy).toHaveBeenNthCalledWith(2, "second query", { country: "in", num: 8, broad: false });
  });
});
