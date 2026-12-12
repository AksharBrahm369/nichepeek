import type { Competitor, FeatureGrid } from "@/lib/schemas/report";
import { GRID_LABELS } from "./labels";
import { GridIcon } from "./GridIcon";
import type { GridValue } from "@/lib/schemas/report";
import { Cite } from "./Sources";

interface Props {
  grid: FeatureGrid;
  competitors: Competitor[];
  ownName: string;
}

export function FeatureTable({ grid, competitors, ownName }: Props) {
  const nameOf = (id?: string) => competitors.find((c) => c.id === id)?.name ?? "";

  return (
    <div className="avoid-break">
      <div className="relative overflow-x-auto rounded-[14px] border border-rule bg-card">
        <table className="w-full min-w-[620px] border-collapse text-[0.95rem]">
          <caption className="sr-only">What each competitor offers, compared with you</caption>
          <thead>
            <tr className="border-b border-rule">
              <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-2">
                What customers look for
              </th>
              {grid.rows.map((row) => (
                <th key={row.competitorId ?? "self"} scope="col" className={`px-3 py-3 text-center align-bottom font-semibold ${row.subject === "self" ? "bg-cobalt-soft text-cobalt" : ""}`}>
                  {row.subject === "self" ? `${ownName} (you)` : nameOf(row.competitorId)}
                  {row.sourceIds && <Cite ids={row.sourceIds} />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.features.map((feature) => (
              <tr key={feature} className="border-b border-rule last:border-0">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  {feature}
                </th>
                {grid.rows.map((row) => {
                  const value: GridValue = row.values[feature] ?? "unknown";
                  const label = GRID_LABELS[value];
                  return (
                    <td key={row.competitorId ?? "self"} className={`px-3 py-3 text-center ${row.subject === "self" ? "bg-cobalt-soft/60" : ""}`} title={label.text}>
                      <GridIcon value={value} />
                      <span className="sr-only">{label.text}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.88rem] text-ink-2">
        {(Object.keys(GRID_LABELS) as GridValue[]).map((value) => (
          <li key={value} className="flex items-center gap-1.5">
            <GridIcon value={value} size={15} />
            {GRID_LABELS[value].text}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[0.88rem] text-ink-2">Your column comes from your own answers. Theirs comes from their websites.</p>
    </div>
  );
}
