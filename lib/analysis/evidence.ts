import type { Report } from "@/lib/schemas/report";

/**
 * Enforces the evidence rule: a fact without a valid source is removed or shown as unknown.
 * Unknown source IDs (for example, ones the model invented) are dropped first.
 */
export function enforceEvidence(report: Report): Report {
  const validIds = new Set(report.sources.map((s) => s.id));
  const keep = (ids: string[]) => [...new Set(ids.filter((id) => validIds.has(id)))];

  const competitors = report.competitors
    .map((c) => {
      const positioning = keep(c.positioningLine.sourceIds);
      const audience = keep(c.targetAudience.sourceIds);
      const features = keep(c.mainFeatures.sourceIds);
      const pricing = keep(c.pricing.sourceIds);

      return {
        ...c,
        positioningLine: positioning.length ? { ...c.positioningLine, sourceIds: positioning } : { value: null, sourceIds: [] },
        targetAudience: audience.length ? { ...c.targetAudience, sourceIds: audience } : { value: null, sourceIds: [] },
        mainFeatures:
          features.length && c.mainFeatures.value?.length
            ? { ...c.mainFeatures, sourceIds: features }
            : { value: null, sourceIds: [] },
        pricing: pricing.length
          ? { ...c.pricing, sourceIds: pricing }
          : { value: null, entryPriceMonthly: null, currency: null, hasFreePlan: null, sourceIds: [] },
        strengths: c.strengths
          .map((s) => ({ ...s, sourceIds: keep(s.sourceIds) }))
          .filter((s) => s.sourceIds.length > 0),
        weaknesses: c.weaknesses
          .map((w) => ({ ...w, sourceIds: keep(w.sourceIds) }))
          .filter((w) => w.sourceIds.length > 0),
      };
    })
    // A competitor with no surviving evidence at all is not verified.
    .filter((c) =>
      [c.positioningLine, c.targetAudience, c.mainFeatures, c.pricing].some((claim) => claim.sourceIds.length > 0),
    );

  const competitorIds = new Set(competitors.map((c) => c.id));

  return {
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
}
