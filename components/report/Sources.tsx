"use client";

import { createContext, useContext } from "react";
import type { Report, Source } from "@/lib/schemas/report";
import { formatDate } from "@/lib/utils/dates";

interface SourceEntry {
  number: number;
  source: Source;
  /** The exact words taken from this source anywhere in the report. */
  quotes: string[];
}

const SourcesContext = createContext<Map<string, SourceEntry>>(new Map());

export function buildSourceIndex(report: Report): Map<string, SourceEntry> {
  const quotes = new Map<string, Set<string>>();
  const note = (ids: string[], quote: string | null) => {
    if (!quote) return;
    ids.forEach((id) => (quotes.get(id) ?? quotes.set(id, new Set()).get(id)!).add(quote));
  };
  for (const c of report.competitors) {
    note(c.headline.sourceIds, c.headline.quote);
    note(c.targetAudience.sourceIds, c.targetAudience.quote);
    note(c.pricing.sourceIds, c.pricing.quote);
    c.features.forEach((f) => note(f.sourceIds, f.quote));
    c.strengths.forEach((s) => note(s.sourceIds, s.quote));
    c.weaknesses.forEach((w) => note(w.sourceIds, w.quote));
    c.customerVoice.forEach((v) => note([v.sourceId], v.quote));
  }
  return new Map(
    report.sources.map((source, i) => [source.id, { number: i + 1, source, quotes: [...(quotes.get(source.id) ?? [])] }]),
  );
}

export function SourcesProvider({ index, children }: { index: Map<string, SourceEntry>; children: React.ReactNode }) {
  return <SourcesContext.Provider value={index}>{children}</SourcesContext.Provider>;
}

export function useSources() {
  return useContext(SourcesContext);
}

/** Footnote numbers after a fact. Hovering shows the page and the exact words used. */
export function Cite({ ids, quote }: { ids: string[]; quote?: string | null }) {
  const index = useSources();
  const entries = [...new Set(ids)]
    .map((id) => index.get(id))
    .filter((e): e is SourceEntry => Boolean(e))
    .sort((a, b) => a.number - b.number);
  if (!entries.length) return null;

  return (
    <>
      {entries.map((entry) => (
        <a
          key={entry.source.id}
          href={`#source-${entry.number}`}
          className="fn"
          title={`${quote ? `“${quote}”\n` : ""}${entry.source.title}\n${entry.source.url}\nChecked ${formatDate(entry.source.checkedAt)}`}
          aria-label={`Source ${entry.number}: ${entry.source.title}`}
        >
          {entry.number}
        </a>
      ))}
    </>
  );
}

export function NotStated({ children = "Not stated on their website" }: { children?: React.ReactNode }) {
  return <span className="text-ink-2 italic">{children}</span>;
}
