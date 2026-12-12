import { googleSearch, isGoogleConfigured } from "./google";
import { isTavilyConfigured, tavilySearch } from "./tavily";
import type { GoogleExtras, SearchOptions, SearchResult } from "./types";

export type { SearchResult } from "./types";

export function isSearchConfigured(): boolean {
  return isGoogleConfigured() || isTavilyConfigured();
}

export function searchProviderName(): string {
  if (isGoogleConfigured() && isTavilyConfigured()) return "Google + Tavily";
  return isGoogleConfigured() ? "Google" : "Tavily";
}

/** Counts searches so the report can say how much ground it covered. */
export class SearchClient {
  searchesRun = 0;

  /**
   * Searches Google when a key is set, otherwise Tavily. With `broad`, both are used
   * and merged, which finds more competitors for the discovery step.
   */
  async search(query: string, options: SearchOptions & { broad?: boolean } = {}): Promise<SearchResult[]> {
    const jobs: Promise<SearchResult[]>[] = [];
    if (isGoogleConfigured()) jobs.push(this.google(query, options).then((r) => r.results));
    if (isTavilyConfigured() && (options.broad || !isGoogleConfigured())) {
      this.searchesRun++;
      jobs.push(tavilySearch(query, options.num ?? 8));
    }

    const settled = await Promise.allSettled(jobs);
    const merged: SearchResult[] = [];
    const seen = new Set<string>();
    for (const outcome of settled) {
      if (outcome.status === "rejected") {
        console.error(`[search] "${query}"`, outcome.reason);
        continue;
      }
      for (const result of outcome.value) {
        const key = result.url.replace(/[#?].*$/, "").replace(/\/$/, "");
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(result);
      }
    }
    return merged;
  }

  /**
   * Google, with the knowledge-panel website. Falls back to Tavily (without the panel)
   * when only a Tavily key is set, and returns nothing on failure rather than stopping the report.
   */
  async google(
    query: string,
    options: SearchOptions = {},
  ): Promise<{ results: SearchResult[]; extras: GoogleExtras }> {
    const none = { results: [], extras: { knowledgeWebsite: null } };
    try {
      if (isGoogleConfigured()) {
        this.searchesRun++;
        return await googleSearch(query, options);
      }
      if (isTavilyConfigured()) {
        this.searchesRun++;
        return { results: await tavilySearch(query, options.num ?? 8), extras: { knowledgeWebsite: null } };
      }
    } catch (error) {
      console.error(`[search] "${query}"`, error);
    }
    return none;
  }
}
