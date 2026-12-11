import type { Similarity } from "@/lib/schemas/report";
import { BAND_LABELS, BAND_STYLES } from "./labels";

export function SimilarityBar({ similarity, showLabel = true }: { similarity: Similarity; showLabel?: boolean }) {
  const style = BAND_STYLES[similarity.band];
  return (
    <div className="min-w-32">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold tabular-nums">{similarity.total}/10</span>
        {showLabel && <span className={`text-xs ${style.text}`}>{BAND_LABELS[similarity.band]}</span>}
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${similarity.total * 10}%` }} />
      </div>
    </div>
  );
}

const PARTS: { key: keyof Omit<Similarity, "total" | "band">; label: string; max: number }[] = [
  { key: "problem", label: "Problem", max: 3 },
  { key: "customer", label: "Customer", max: 3 },
  { key: "features", label: "Features", max: 2 },
  { key: "price", label: "Price", max: 1 },
  { key: "distribution", label: "Channel", max: 1 },
];

export function SimilarityBreakdown({ similarity }: { similarity: Similarity }) {
  return (
    <dl className="grid grid-cols-5 gap-2 text-center">
      {PARTS.map((part) => (
        <div key={part.key} className="rounded-lg bg-surface-2 px-1 py-2">
          <dt className="text-[10px] uppercase tracking-wide text-muted">{part.label}</dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums">
            {similarity[part.key]}/{part.max}
          </dd>
        </div>
      ))}
    </dl>
  );
}
