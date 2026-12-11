"use client";

import { useEffect, useState } from "react";
import { ANALYZE_STAGES, STAGE_TEXT, type AnalyzeStage } from "@/lib/schemas/report";

export interface ProgressLine {
  stage: AnalyzeStage;
  message: string;
  at: number;
}

interface Props {
  currentStage: AnalyzeStage | null;
  lines: ProgressLine[];
}

export function AnalysisProgress({ currentStage, lines }: Props) {
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const currentIndex = currentStage ? ANALYZE_STAGES.indexOf(currentStage) : -1;
  const seconds = Math.floor((now - started) / 1000);

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 md:p-8" aria-live="polite">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold">Analysing your market</h3>
          <p className="mt-1 text-sm text-muted">
            This usually takes 1 to 3 minutes. Every competitor is checked on its own website.
          </p>
        </div>
        <span className="rounded-lg bg-surface-2 px-3 py-1.5 text-sm tabular-nums text-muted">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      </div>

      <ol className="mt-6 space-y-3">
        {ANALYZE_STAGES.map((stage, index) => {
          const state = index < currentIndex ? "done" : index === currentIndex ? "active" : "waiting";
          return (
            <li key={stage} className="flex items-center gap-3">
              <span
                className={
                  state === "done"
                    ? "grid h-6 w-6 place-items-center rounded-full bg-emerald-500/20 text-xs text-emerald-300"
                    : state === "active"
                      ? "grid h-6 w-6 place-items-center rounded-full border-2 border-accent border-t-transparent animate-spin"
                      : "grid h-6 w-6 place-items-center rounded-full border border-line"
                }
                aria-hidden
              >
                {state === "done" ? "✓" : ""}
              </span>
              <span className={state === "waiting" ? "text-muted" : "text-ink"}>{STAGE_TEXT[stage]}</span>
            </li>
          );
        })}
      </ol>

      {lines.length > 0 && (
        <div className="mt-6 max-h-48 overflow-y-auto rounded-xl bg-surface-2 p-4 font-mono text-xs leading-relaxed text-muted">
          {lines.slice(-12).map((line, i) => (
            <p key={`${line.at}-${i}`}>› {line.message}</p>
          ))}
        </div>
      )}
    </div>
  );
}
