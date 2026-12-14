import type { SearchResult } from "./types";
import { createAnalysisRequestSignal } from "@/lib/ai/deadline";

const TIMEOUT_MS = 30_000;

function baseUrl(): string {
  return process.env.TAVILY_BASE_URL || "https://api.tavily.com";
}

export function isTavilyConfigured(): boolean {
  return Boolean(process.env.TAVILY_API_KEY);
}

export async function tavilySearch(query: string, maxResults = 8): Promise<SearchResult[]> {
  const response = await fetch(`${baseUrl()}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
    body: JSON.stringify({ query, max_results: maxResults, search_depth: "basic" }),
    signal: createAnalysisRequestSignal(TIMEOUT_MS),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Tavily search failed (${response.status}): ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as { results?: Partial<SearchResult>[] };
  return (data.results ?? [])
    .filter((r): r is SearchResult => Boolean(r.url && r.title))
    .map((r) => ({ title: r.title, url: r.url, content: (r.content ?? "").slice(0, 600) }));
}

/**
 * Reads a page that our own fetch could not (sites that block plain HTTP clients
 * or only render text with JavaScript). Returns null when not configured or on failure.
 */
export async function tavilyExtract(url: string): Promise<string | null> {
  if (!isTavilyConfigured()) return null;
  try {
    const response = await fetch(`${baseUrl()}/extract`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
      body: JSON.stringify({ urls: [url] }),
      signal: createAnalysisRequestSignal(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { results?: { raw_content?: string }[] };
    return data.results?.[0]?.raw_content?.trim() || null;
  } catch {
    return null;
  }
}
