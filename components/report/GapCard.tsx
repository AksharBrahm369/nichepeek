import type { Gap, Source } from "@/lib/schemas/report";
import { CALL_LABELS, CALL_STYLES, CHECK_LABELS } from "./labels";
import { SourceTags } from "./SourceTags";

const GOOD = new Set(["pass", "low"]);
const BAD = new Set(["fail", "high"]);

export function GapCard({ gap, sources }: { gap: Gap; sources: Map<string, Source> }) {
  return (
    <article className="print-break-inside-avoid rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-lg font-semibold">{gap.title}</h3>
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ring-1 ${CALL_STYLES[gap.call]}`}>
          {CALL_LABELS[gap.call]}
        </span>
      </div>

      <p className="mt-3 leading-relaxed text-muted">
        {gap.description}
        <SourceTags ids={gap.evidenceSourceIds} sources={sources} />
      </p>

      <p className="mt-4 rounded-xl bg-surface-2 p-4 text-sm leading-relaxed">
        <span className="font-semibold">Why: </span>
        {gap.reason}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {(Object.keys(CHECK_LABELS) as (keyof typeof CHECK_LABELS)[]).map((key) => {
          const value = gap.checks[key];
          const tone = GOOD.has(value) ? "text-emerald-300" : BAD.has(value) ? "text-rose-300" : "text-amber-200";
          return (
            <span key={key} className="rounded-lg border border-line px-2.5 py-1 text-xs">
              <span className="text-muted">{CHECK_LABELS[key]}: </span>
              <span className={`font-medium capitalize ${tone}`}>{value}</span>
            </span>
          );
        })}
        <span
          className="ml-auto rounded-lg bg-surface-2 px-2.5 py-1 text-xs tabular-nums"
          title="Pain × Rivals' weakness × Hard to copy × Fit, each 1 to 5"
        >
          Priority {gap.priority.score}
          <span className="text-muted"> / 625</span>
        </span>
      </div>
    </article>
  );
}
