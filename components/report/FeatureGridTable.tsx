import type { Competitor, FeatureGrid, Source } from "@/lib/schemas/report";
import { GRID_STYLES } from "./labels";
import { SourceTags } from "./SourceTags";

interface Props {
  grid: FeatureGrid;
  competitors: Competitor[];
  ownName: string;
  sources: Map<string, Source>;
}

export function FeatureGridTable({ grid, competitors, ownName, sources }: Props) {
  const nameOf = (id?: string) => competitors.find((c) => c.id === id)?.name ?? id ?? "";

  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-surface-2 text-xs text-muted">
          <tr>
            <th className="px-4 py-3 text-left font-medium uppercase tracking-wide">Feature</th>
            {grid.rows.map((row) => (
              <th key={row.competitorId ?? "self"} className="px-3 py-3 text-center font-semibold text-ink">
                {row.subject === "self" ? (
                  <span className="text-accent">{ownName} (you)</span>
                ) : (
                  <>
                    {nameOf(row.competitorId)}
                    <div className="mt-1 font-normal">
                      <SourceTags ids={row.sourceIds ?? []} sources={sources} />
                    </div>
                  </>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-surface">
          {grid.features.map((feature) => (
            <tr key={feature}>
              <td className="px-4 py-3 font-medium">{feature}</td>
              {grid.rows.map((row) => {
                const value = row.values[feature] ?? "unknown";
                return (
                  <td key={row.competitorId ?? "self"} className="px-3 py-3 text-center">
                    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium capitalize ${GRID_STYLES[value]}`}>
                      {value}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line bg-surface px-4 py-2.5 text-xs text-muted">
        Your column is based on your own answers. Competitor columns are based on their own pages.
      </p>
    </div>
  );
}
