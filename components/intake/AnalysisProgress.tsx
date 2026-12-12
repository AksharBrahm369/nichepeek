"use client";

import { useEffect, useState } from "react";
import { ANALYZE_STAGES, STAGE_TEXT, type AnalyzeStage } from "@/lib/schemas/report";

export interface ProgressLine {
  stage: AnalyzeStage;
  message: string;
  at: number;
}

interface Props {
  stage: AnalyzeStage | null;
  lines: ProgressLine[];
  found: { name: string; url: string | null }[];
}

export function AnalysisProgress({ stage, lines, found }: Props) {
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const currentIndex = stage ? ANALYZE_STAGES.indexOf(stage) : -1;
  const seconds = Math.floor((now - started) / 1000);
  const latest = lines.at(-1)?.message;

  return (
    <div className="rounded-[14px] border border-rule bg-card" aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule px-6 py-5 md:px-8">
        <div>
          <h3 className="text-[1.6rem]">Working on your report</h3>
          <p className="mt-1 text-ink-2">Usually 1 to 3 minutes. Keep this page open.</p>
        </div>
        <p className="font-display text-[1.6rem] font-bold tabular-nums">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </p>
      </div>

      <div className="grid gap-8 px-6 py-7 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:px-8">
        <ol className="space-y-3">
          {ANALYZE_STAGES.map((s, i) => {
            const state = i < currentIndex ? "done" : i === currentIndex ? "active" : "waiting";
            return (
              <li key={s} className="flex items-start gap-3">
                <span className="mt-[0.3rem] grid h-4 w-4 shrink-0 place-items-center" aria-hidden>
                  {state === "done" && <span className="h-3.5 w-3.5 rounded-full bg-good" />}
                  {state === "active" && <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-cobalt motion-reduce:animate-none" />}
                  {state === "waiting" && <span className="h-3.5 w-3.5 rounded-full border-2 border-rule" />}
                </span>
                <span className={state === "waiting" ? "text-ink-2" : state === "active" ? "font-semibold" : ""}>
                  {STAGE_TEXT[s]}
                  <span className="sr-only">{state === "done" ? " (done)" : state === "active" ? " (in progress)" : ""}</span>
                </span>
              </li>
            );
          })}
          {latest && <li className="pl-7 pt-2 text-[0.92rem] text-ink-2">{latest}</li>}
        </ol>

        <div>
          <p className="font-semibold">Confirmed competitors</p>
          {found.length ? (
            <ul className="mt-2 divide-y divide-rule">
              {found.map((f) => (
                <li key={f.name} className="py-2">
                  <span className="font-semibold">{f.name}</span>
                  {f.url && <span className="block text-[0.88rem] text-ink-2">{f.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[0.95rem] text-ink-2">They'll appear here once we've opened their websites.</p>
          )}
        </div>
      </div>
    </div>
  );
}
