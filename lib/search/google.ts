import type { GoogleExtras, SearchOptions, SearchResult } from "./types";
import { createAnalysisRequestSignal } from "@/lib/ai/deadline";

// Google results through Serper (serper.dev). Google's own Custom Search JSON API
// no longer accepts new customers, so a SERP provider is the practical route.
const TIMEOUT_MS = 20_000;

export function isGoogleConfigured(): boolean {
  return Boolean(process.env.SERPER_API_KEY);
}

export async function googleSearch(
  query: string,
  options: SearchOptions = {},
): Promise<{ results: SearchResult[]; extras: GoogleExtras }> {
  const key = process.env.SERPER_API_KEY;
  if (!key) throw new Error("SERPER_API_KEY is not set");

  const response = await fetch(`${process.env.SERPER_BASE_URL || "https://google.serper.dev"}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-KEY": key },
    body: JSON.stringify({
      q: query,
      num: options.num ?? 10,
      ...(options.country ? { gl: options.country } : {}),
      hl: "en",
    }),
    signal: createAnalysisRequestSignal(TIMEOUT_MS),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Google search failed (${response.status}): ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    organic?: { title?: string; link?: string; snippet?: string }[];
    knowledgeGraph?: { website?: string };
  };

  const results = (data.organic ?? [])
    .filter((r) => r.link && r.title)
    .map((r) => ({ title: r.title!, url: r.link!, content: (r.snippet ?? "").slice(0, 600) }));

  return { results, extras: { knowledgeWebsite: data.knowledgeGraph?.website ?? null } };
}
