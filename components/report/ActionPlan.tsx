import { GAP_CALLS, type Gap } from "@/lib/schemas/report";
import { CALL_HINTS, CALL_LABELS, CHECK_LABELS, CHECK_VALUE_LABELS, PRIORITY_LABELS } from "./labels";
import { Cite } from "./Sources";

const CALL_ACCENT = {
  fix_now: "var(--risk)",
  leapfrog: "var(--cobalt)",
  add_next: "var(--caution)",
  ignore: "#8a93a6",
} as const;

export function ActionPlan({ gaps }: { gaps: Gap[] }) {
  if (!gaps.length) {
    return <p className="text-ink-2">We could not find any gaps that the evidence clearly supports.</p>;
  }

  return (
    <div className="space-y-10">
      {GAP_CALLS.map((call) => {
        const items = gaps.filter((g) => g.call === call);
        if (!items.length) return null;
        return (
          <section key={call}>
            <div className="mb-4 flex items-baseline gap-3 border-b-2 pb-2" style={{ borderColor: CALL_ACCENT[call] }}>
              <h3 className="text-[1.35rem]">{CALL_LABELS[call]}</h3>
              <p className="text-[0.92rem] text-ink-2">{CALL_HINTS[call]}</p>
            </div>
            <div className="space-y-4">
              {items.map((gap) => (
                <GapItem key={gap.id} gap={gap} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function GapItem({ gap }: { gap: Gap }) {
  return (
    <article className="avoid-break rounded-[14px] border border-rule bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-[1.25rem] font-bold tracking-tight">{gap.title}</h4>
        {gap.call !== "ignore" && <span className="text-[0.88rem] font-semibold text-ink-2">{PRIORITY_LABELS[gap.priority.level]}</span>}
      </div>
      <p className="mt-2 max-w-[68ch]">
        {gap.description}
        <Cite ids={gap.evidenceSourceIds} />
      </p>
      <p className="mt-3 max-w-[68ch]">
        <span className="font-semibold">Why: </span>
        {gap.reason}
      </p>
      {gap.firstStep && (
        <p className="mt-3 max-w-[68ch] rounded-lg bg-cobalt-soft px-4 py-3">
          <span className="font-semibold">First step this week: </span>
          {gap.firstStep}
        </p>
      )}
      <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.88rem]">
        {(Object.keys(CHECK_LABELS) as (keyof typeof CHECK_LABELS)[]).map((key) => (
          <div key={key} className="flex gap-1.5">
            <dt className="text-ink-2">{CHECK_LABELS[key]}:</dt>
            <dd className="font-semibold">{CHECK_VALUE_LABELS[gap.checks[key]] ?? "Not sure"}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
