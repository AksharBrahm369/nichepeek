import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import type { Competitor, Source } from "@/lib/schemas/report";
import { describeIntake } from "./shared";

const ids = z.array(z.string()).default([]);
const rating = z.coerce.number().default(3);

export const analysisOutputSchema = z.object({
  summary: z.string().min(1),
  featureGrid: z.object({
    features: z.array(z.string()).min(1).max(10),
    rows: z.array(z.object({ competitorId: z.string(), values: z.record(z.string(), z.string()) })),
  }),
  gaps: z
    .array(
      z.object({
        title: z.string(),
        description: z.string(),
        evidenceSourceIds: ids,
        checks: z.object({
          demand: z.string().default("unknown"),
          competitorFailure: z.string().default("unknown"),
          revenueLink: z.string().default("unknown"),
          buildEffortAndFit: z.string().default("unknown"),
          copyRisk: z.string().default("unknown"),
        }),
        priority: z.object({ pain: rating, rivalsWeakness: rating, hardToCopy: rating, fit: rating }),
        call: z.string(),
        reason: z.string(),
      }),
    )
    .max(8),
  moreImportantThanGaps: z
    .array(z.object({ topic: z.string(), point: z.string(), sourceIds: ids }))
    .max(5)
    .default([]),
  answerToBiggestQuestion: z.object({ answer: z.string(), sourceIds: ids }),
});

export type AnalysisOutput = z.infer<typeof analysisOutputSchema>;

export const ANALYSIS_SYSTEM =
  "TASK: analysis. You find the gaps competitors miss and decide which ones a business should act on.";

export function analysisPrompt(intake: Intake, competitors: Competitor[], sources: Source[]): string {
  const facts = competitors
    .map((c) =>
      JSON.stringify({
        competitorId: c.id,
        name: c.name,
        type: c.type,
        description: c.description,
        positioning: c.positioningLine,
        audience: c.targetAudience,
        features: c.mainFeatures,
        pricing: c.pricing,
        strengths: c.strengths,
        weaknesses: c.weaknesses,
        similarityTotal: c.similarity.total,
      }),
    )
    .join("\n");
  const sourceList = sources.map((s) => `${s.id}: ${s.title} (${s.url})`).join("\n");

  return `The business:
${describeIntake(intake)}

Verified competitor facts (one JSON object per line):
${facts}

Sources:
${sourceList}

Write the analysis. Use only the facts above and the owner's own answers. Cite source IDs for every claim about a competitor.

1. summary: 2 to 3 sentences on where this business stands against its competitors.
2. featureGrid: 5 to 8 features that matter to the target customer. Include the business's own features and the competitors' key features. One row per competitorId above, plus one row with competitorId "self" for the business (based on its own answers). Each value is one of: strong, partial, weak, missing, unknown. Use unknown when the facts do not say.
3. gaps: 2 to 5 things the target customers need that competitors do badly or not at all. For each:
   - evidenceSourceIds: the sources that show the competitors' weakness.
   - checks: demand, competitorFailure, revenueLink, buildEffortAndFit as pass / partial / fail / unknown; copyRisk as low / medium / high.
   - priority: pain, rivalsWeakness, hardToCopy, fit, each 1 to 5.
   - call: fix_now, add_next, leapfrog or ignore. Use ignore when competitors already do it well or it does not fit the business, and say why.
   - reason: one sentence.
4. moreImportantThanGaps: 1 to 3 points that matter more than any single gap (pricing, distribution, trust, speed, or a large incumbent), each with sourceIds.
5. answerToBiggestQuestion: a direct, practical answer to "${intake.biggestQuestion}" in 2 to 4 sentences, with sourceIds.

JSON format:
{
  "summary": "",
  "featureGrid": { "features": [""], "rows": [ { "competitorId": "self", "values": { "Feature": "strong" } } ] },
  "gaps": [ { "title": "", "description": "", "evidenceSourceIds": [], "checks": { "demand": "pass", "competitorFailure": "pass", "revenueLink": "pass", "buildEffortAndFit": "pass", "copyRisk": "low" }, "priority": { "pain": 3, "rivalsWeakness": 3, "hardToCopy": 3, "fit": 3 }, "call": "add_next", "reason": "" } ],
  "moreImportantThanGaps": [ { "topic": "", "point": "", "sourceIds": [] } ],
  "answerToBiggestQuestion": { "answer": "", "sourceIds": [] }
}`;
}
