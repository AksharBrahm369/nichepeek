import type { Report } from "@/lib/schemas/report";

/**
 * The evidence rule, applied to the finished report:
 * - source IDs that do not exist are dropped;
 * - a fact left with no source becomes "not stated" or is removed;
 * - a competitor with no verified facts at all is removed;
 * - sources nothing refers to are removed, so every listed source is used.
 * Quote checks happen earlier, in the teardown step, where the page text is available.
 */
export function enforceEvidence(report: Report): Report {
  const validIds = new Set(report.sources.map((s) => s.id));
  const keep = (ids: string[]) => [...new Set(ids.filter((id) => validIds.has(id)))];

  const competitors = report.competitors
    .map((c) => {
      const headline = keep(c.headline.sourceIds);
      const audience = keep(c.targetAudience.sourceIds);
      const pricing = keep(c.pricing.sourceIds);
      return {
        ...c,
        headline: headline.length ? { ...c.headline, sourceIds: headline } : { value: null, sourceIds: [], quote: null },
        targetAudience: audience.length ? { ...c.targetAudience, sourceIds: audience } : { value: null, sourceIds: [], quote: null },
        features: c.features.map((f) => ({ ...f, sourceIds: keep(f.sourceIds) })).filter((f) => f.sourceIds.length > 0),
        pricing: pricing.length
          ? { ...c.pricing, sourceIds: pricing }
          : { summary: null, entryPrice: null, currency: null, billingPeriod: "unknown" as const, monthlyPrice: null, hasFreePlan: null, hasFreeTrial: null, sourceIds: [], quote: null },
        strengths: c.strengths.map((s) => ({ ...s, sourceIds: keep(s.sourceIds) })).filter((s) => s.sourceIds.length > 0),
        weaknesses: c.weaknesses.map((w) => ({ ...w, sourceIds: keep(w.sourceIds) })).filter((w) => w.sourceIds.length > 0),
        customerVoice: c.customerVoice.filter((v) => validIds.has(v.sourceId)),
      };
    })
    .filter(
      (c) =>
        c.headline.sourceIds.length > 0 ||
        c.targetAudience.sourceIds.length > 0 ||
        c.features.length > 0 ||
        c.pricing.sourceIds.length > 0,
    );

  const competitorIds = new Set(competitors.map((c) => c.id));

  const cleaned: Report = {
    ...report,
    competitors,
    featureGrid: {
      ...report.featureGrid,
      rows: report.featureGrid.rows
        .filter((row) => row.subject === "self" || (row.competitorId && competitorIds.has(row.competitorId)))
        .map((row) => (row.sourceIds ? { ...row, sourceIds: keep(row.sourceIds) } : row)),
    },
    gaps: report.gaps
      .map((g) => ({ ...g, evidenceSourceIds: keep(g.evidenceSourceIds) }))
      .filter((g) => g.evidenceSourceIds.length > 0),
    moreImportantThanGaps: report.moreImportantThanGaps
      .map((m) => ({ ...m, sourceIds: keep(m.sourceIds) }))
      .filter((m) => m.sourceIds.length > 0),
    answerToBiggestQuestion: {
      ...report.answerToBiggestQuestion,
      sourceIds: keep(report.answerToBiggestQuestion.sourceIds),
    },
  };

  return { ...cleaned, sources: cleaned.sources.filter((s) => referencedIds(cleaned).has(s.id)) };
}

function referencedIds(report: Report): Set<string> {
  const ids = new Set<string>();
  const add = (list: string[] | undefined) => list?.forEach((id) => ids.add(id));
  for (const c of report.competitors) {
    add(c.headline.sourceIds);
    add(c.targetAudience.sourceIds);
    add(c.pricing.sourceIds);
    c.features.forEach((f) => add(f.sourceIds));
    c.strengths.forEach((s) => add(s.sourceIds));
    c.weaknesses.forEach((w) => add(w.sourceIds));
    c.customerVoice.forEach((v) => ids.add(v.sourceId));
  }
  report.featureGrid.rows.forEach((r) => add(r.sourceIds));
  report.gaps.forEach((g) => add(g.evidenceSourceIds));
  report.moreImportantThanGaps.forEach((m) => add(m.sourceIds));
  add(report.answerToBiggestQuestion.sourceIds);
  return ids;
}
