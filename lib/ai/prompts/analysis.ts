import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import type { Competitor, Source } from "@/lib/schemas/report";
import { describeIntake, PLAIN_WRITING } from "./shared";

const ids = z.array(z.string()).default([]);
const rating = z.coerce.number().default(3);

export const analysisOutputSchema = z.object({
  bottomLine: z.array(z.string()).min(1).max(4),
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
        firstStep: z.string().nullable().default(null),
      }),
    )
    .max(8),
  moreImportantThanGaps: z.array(z.object({ topic: z.string(), point: z.string(), sourceIds: ids })).max(4).default([]),
  answerToBiggestQuestion: z.object({ answer: z.string(), sourceIds: ids }),
});

export type AnalysisOutput = z.infer<typeof analysisOutputSchema>;

export const ANALYSIS_SYSTEM =
  "TASK: analysis. You explain where a business stands against its competitors and what it should do next, in plain words.";

export function analysisPrompt(intake: Intake, competitors: Competitor[], sources: Source[]): string {
  const facts = competitors
    .map((c) =>
      JSON.stringify({
        competitorId: c.id,
        name: c.name,
        type: c.type,
        closeness: `${c.similarity.total}/10`,
        description: c.description,
        audience: c.targetAudience.value,
        features: c.features.map((f) => ({ name: f.name, sourceIds: f.sourceIds })),
        pricing: { summary: c.pricing.summary, monthly: c.pricing.monthlyPrice, currency: c.pricing.currency, freePlan: c.pricing.hasFreePlan, sourceIds: c.pricing.sourceIds },
        strengths: c.strengths.map((s) => ({ value: s.value, sourceIds: s.sourceIds })),
        weaknesses: c.weaknesses.map((w) => ({ value: w.value, kind: w.kind, sourceIds: w.sourceIds })),
        whatUsersSay: c.customerVoice,
      }),
    )
    .join("\n");
  const sourceList = sources.map((s) => `${s.id}: ${s.title} (${s.url})`).join("\n");

  return `The business:
${describeIntake(intake)}

Checked facts about its competitors (one per line; every fact has been verified against its source):
${facts}

Sources:
${sourceList}

Use only these facts and the owner's own answers. Cite source IDs for every claim about a competitor.

1. bottomLine: 3 short sentences a busy owner reads first: who the main rival is, the biggest opening, and the one thing to do next. Name names and prices.
2. featureGrid: 5 to 8 things the target customer cares about. One row per competitorId, plus a row with competitorId "self" based on the owner's answers. Values: strong, partial, weak, missing, or unknown (unknown when the facts do not say).
3. gaps: 2 to 5 openings: things customers need that competitors do badly or not at all. Complaints from users are the best evidence. For each:
   - title: a plain phrase ("No WhatsApp reminders").
   - description: 1 to 2 sentences on what is missing and who it hurts.
   - evidenceSourceIds: sources that show it.
   - checks: demand, competitorFailure, revenueLink, buildEffortAndFit = pass, partial, fail or unknown; copyRisk = low, medium or high.
   - priority: pain, rivalsWeakness, hardToCopy, fit, each 1 to 5.
   - call: fix_now (do this first), leapfrog (do it clearly better than them), add_next (worth doing later) or ignore (not worth it; say why).
   - reason: one plain sentence.
   - firstStep: one concrete action for this week (null for ignore).
4. moreImportantThanGaps: 1 to 3 things that matter more than any single feature (price, how customers find you, trust, a big company moving in), each with sourceIds.
5. answerToBiggestQuestion: answer "${intake.biggestQuestion}" directly in 2 to 4 sentences. Start with the answer, then the reason. Cite sources.

${PLAIN_WRITING}

JSON format:
{
  "bottomLine": ["", "", ""],
  "featureGrid": { "features": [""], "rows": [ { "competitorId": "self", "values": { "Feature": "strong" } } ] },
  "gaps": [ { "title": "", "description": "", "evidenceSourceIds": [], "checks": { "demand": "pass", "competitorFailure": "pass", "revenueLink": "pass", "buildEffortAndFit": "pass", "copyRisk": "low" }, "priority": { "pain": 3, "rivalsWeakness": 3, "hardToCopy": 3, "fit": 3 }, "call": "add_next", "reason": "", "firstStep": "" } ],
  "moreImportantThanGaps": [ { "topic": "", "point": "", "sourceIds": [] } ],
  "answerToBiggestQuestion": { "answer": "", "sourceIds": [] }
}`;
}
