const SEARCH_TIMEOUT_MS = 30_000;

export interface SearchResult {
  title: string;
  url: string;
  content: string;
}

function baseUrl(): string {
  return process.env.TAVILY_BASE_URL || "https://api.tavily.com";
}

function apiKey(): string {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error("TAVILY_API_KEY is not set");
  return key;
}

export function isSearchConfigured(): boolean {
  return Boolean(process.env.TAVILY_API_KEY);
}

export async function searchWeb(query: string, maxResults = 8): Promise<SearchResult[]> {
  const response = await fetch(`${baseUrl()}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey()}` },
    body: JSON.stringify({ query, max_results: maxResults, search_depth: "basic" }),
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Search failed (${response.status}): ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as { results?: Partial<SearchResult>[] };
  return (data.results ?? [])
    .filter((r): r is SearchResult => Boolean(r.url && r.title))
    .map((r) => ({ title: r.title, url: r.url, content: (r.content ?? "").slice(0, 600) }));
}

/**
 * Fallback reader for pages our own fetch could not read (for example, sites that
 * block plain HTTP clients or render text with JavaScript).
 */
export async function extractPage(url: string): Promise<string | null> {
  try {
    const response = await fetch(`${baseUrl()}/extract`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey()}` },
      body: JSON.stringify({ urls: [url] }),
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { results?: { url: string; raw_content?: string }[] };
    const text = data.results?.[0]?.raw_content?.trim();
    return text ? text : null;
  } catch {
    return null;
  }
}
