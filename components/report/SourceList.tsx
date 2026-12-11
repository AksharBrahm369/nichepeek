"use client";

import { formatDate } from "@/lib/utils/dates";
import { hostOf } from "./format";
import { SOURCE_TYPE_LABELS } from "./labels";
import { useSources } from "./Sources";

export function SourceList() {
  const entries = [...useSources().values()].sort((a, b) => a.number - b.number);

  return (
    <ol className="space-y-5">
      {entries.map(({ number, source, quotes }) => (
        <li key={source.id} id={`source-${number}`} className="avoid-break grid scroll-mt-6 grid-cols-[2.2rem_minmax(0,1fr)] gap-x-2">
          <span className="font-semibold tabular-nums text-cobalt">{number}</span>
          <div>
            <p className="font-semibold">{source.title}</p>
            <p className="text-[0.9rem] text-ink-2">
              {SOURCE_TYPE_LABELS[source.sourceType]}, checked {formatDate(source.checkedAt)}.{" "}
              <a href={source.url} target="_blank" rel="noreferrer" className="link break-all">
                {hostOf(source.url)}
                {new URL(source.url).pathname.length > 1 ? new URL(source.url).pathname : ""}
              </a>
            </p>
            {quotes.length > 0 && (
              <ul className="mt-2 space-y-1 text-[0.93rem]">
                {quotes.slice(0, 4).map((q) => (
                  <li key={q}>
                    <span className="mark">“{q}”</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
