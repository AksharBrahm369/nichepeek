import type { AnalysisOutput } from "@/lib/ai/prompts/analysis";
import { CHECK_RESULTS, GAP_CALLS, GRID_VALUES, type Competitor, type Gap, type Report } from "@/lib/schemas/report";
import { pickEnum, scorePriority } from "./scoring";

export function buildFeatureGrid(grid: AnalysisOutput["featureGrid"], competitors: Competitor[]): Report["featureGrid"] {
  const features = [...new Set(grid.features.map((f) => f.trim()).filter(Boolean))].slice(0, 8);
  const rowFor = (key: string) => grid.rows.find((r) => r.competitorId.toLowerCase() === key.toLowerCase());
  const valuesFor = (raw: Record<string, string> | undefined) => {
    // Match feature names loosely: the model sometimes changes case or spacing.
    const lookup = new Map(Object.entries(raw ?? {}).map(([k, v]) => [k.toLowerCase().trim(), v]));
    return Object.fromEntries(features.map((f) => [f, pickEnum(lookup.get(f.toLowerCase()), GRID_VALUES, "unknown")]));
  };

  return {
    features,
    rows: [
      { subject: "self", values: valuesFor(rowFor("self")?.values) },
      ...competitors.map((c) => ({
        subject: "competitor" as const,
        competitorId: c.id,
        values: valuesFor(rowFor(c.id)?.values),
        sourceIds: [...new Set([...c.features.flatMap((f) => f.sourceIds), ...c.pricing.sourceIds])],
      })),
    ],
  };
}

const CALL_ORDER = { fix_now: 0, leapfrog: 1, add_next: 2, ignore: 3 } as const;

export function buildGaps(raw: AnalysisOutput["gaps"]): Gap[] {
  return raw
    .map((g) => {
      const call = pickEnum(g.call, GAP_CALLS, "add_next");
      return {
        id: "",
        title: g.title,
        description: g.description,
        evidenceSourceIds: g.evidenceSourceIds,
        checks: {
          demand: pickEnum(g.checks.demand, CHECK_RESULTS, "unknown"),
          competitorFailure: pickEnum(g.checks.competitorFailure, CHECK_RESULTS, "unknown"),
          revenueLink: pickEnum(g.checks.revenueLink, CHECK_RESULTS, "unknown"),
          buildEffortAndFit: pickEnum(g.checks.buildEffortAndFit, CHECK_RESULTS, "unknown"),
          copyRisk: pickEnum(g.checks.copyRisk, CHECK_RESULTS, "unknown"),
        },
        priority: scorePriority(g.priority),
        call,
        reason: g.reason,
        firstStep: call === "ignore" ? null : g.firstStep?.trim() || null,
      };
    })
    .sort((a, b) => CALL_ORDER[a.call] - CALL_ORDER[b.call] || b.priority.score - a.priority.score)
    .map((g, i) => ({ ...g, id: `G${i + 1}` }));
}
