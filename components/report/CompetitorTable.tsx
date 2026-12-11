import type { Competitor, Source } from "@/lib/schemas/report";
import { TYPE_LABELS } from "./labels";
import { SimilarityBar } from "./SimilarityBar";
import { SourceTags, Unknown } from "./SourceTags";

interface Props {
  competitors: Competitor[];
  sources: Map<string, Source>;
}

export function CompetitorTable({ competitors, sources }: Props) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-surface-2 text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-3 font-medium">Competitor</th>
            <th className="px-4 py-3 font-medium">Similarity</th>
            <th className="px-4 py-3 font-medium">Entry price</th>
            <th className="px-4 py-3 font-medium">Free plan</th>
            <th className="px-4 py-3 font-medium">Who it is for</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-surface">
          {competitors.map((c) => (
            <tr key={c.id} className="align-top">
              <td className="px-4 py-4">
                <a href={`#competitor-${c.id}`} className="font-semibold hover:text-accent">
                  {c.name}
                </a>
                <div className="mt-0.5 text-xs text-muted">{TYPE_LABELS[c.type]}</div>
              </td>
              <td className="px-4 py-4">
                <SimilarityBar similarity={c.similarity} />
              </td>
              <td className="px-4 py-4">
                {c.pricing.value ? (
                  <>
                    {c.pricing.value}
                    <SourceTags ids={c.pricing.sourceIds} sources={sources} />
                  </>
                ) : (
                  <Unknown />
                )}
              </td>
              <td className="px-4 py-4">
                {c.pricing.hasFreePlan === null ? <Unknown /> : c.pricing.hasFreePlan ? "Yes" : "No"}
              </td>
              <td className="px-4 py-4">
                {c.targetAudience.value ? (
                  <>
                    {c.targetAudience.value}
                    <SourceTags ids={c.targetAudience.sourceIds} sources={sources} />
                  </>
                ) : (
                  <Unknown />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
