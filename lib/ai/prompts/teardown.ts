import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import { describeIntake, PLAIN_WRITING } from "./shared";

const text = z.string().nullable().default(null);
const evidence = { sourceId: text, quote: text };
const score = z.coerce.number().default(0);

export const teardownOutputSchema = z.object({
  isRealProduct: z.boolean().default(true),
  description: z.string().min(1),
  closenessReason: z.string().default(""),
  headline: z.object({ value: text, ...evidence }).default({ value: null, sourceId: null, quote: null }),
  targetAudience: z.object({ value: text, ...evidence }).default({ value: null, sourceId: null, quote: null }),
  features: z.array(z.object({ name: z.string(), ...evidence })).default([]),
  pricing: z
    .object({
      summary: text,
      entryPrice: z.coerce.number().nullable().default(null),
      currency: text,
      billingPeriod: z.string().default("unknown"),
      hasFreePlan: z.boolean().nullable().default(null),
      hasFreeTrial: z.boolean().nullable().default(null),
      ...evidence,
    })
    .default({ summary: null, entryPrice: null, currency: null, billingPeriod: "unknown", hasFreePlan: null, hasFreeTrial: null, sourceId: null, quote: null }),
  similarity: z.object({ problem: score, customer: score, features: score, price: score, distribution: score }),
  strengths: z.array(z.object({ value: z.string(), ...evidence })).default([]),
  weaknesses: z
    .array(z.object({ value: z.string(), kind: z.string().default("stated"), ...evidence }))
    .default([]),
  customerVoice: z
    .array(z.object({ quote: z.string(), sentiment: z.string(), sourceId: z.string() }))
    .default([]),
});

export type TeardownOutput = z.infer<typeof teardownOutputSchema>;

export const TEARDOWN_SYSTEM =
  "TASK: teardown. You record facts about one competitor, copying the exact words from its pages as proof.";

export interface TeardownPage {
  sourceId: string;
  url: string;
  text: string;
  kind: "own_site" | "review";
}

export function teardownPrompt(intake: Intake, competitor: { name: string; type: string }, pages: TeardownPage[]): string {
  const own = pages.filter((p) => p.kind === "own_site");
  const reviews = pages.filter((p) => p.kind === "review");
  const block = (p: TeardownPage) => `=== ${p.sourceId} (${p.url}) ===\n${p.text.slice(0, 6_000)}`;

  return `The business we are helping:
${describeIntake(intake)}

Competitor: ${competitor.name} (type: ${competitor.type})

THE COMPETITOR'S OWN PAGES:
${own.map(block).join("\n\n")}

${reviews.length ? `WHAT PEOPLE SAY ABOUT IT (Google results from review sites and forums):\n${reviews.slice(0, 5).map(block).join("\n\n")}` : "No review results were found."}

Record facts about ${competitor.name}.

Proof rules (most important):
- Every fact has a sourceId and a quote. The quote is copied word for word from that source: 3 to 25 words, no changes, no "...".
- Facts about the product (headline, audience, features, pricing, stated strengths) must come from its own pages.
- If a fact is not in the material, use null. Do not guess. A missing fact is better than a wrong one.

Fields:
- isRealProduct: false if these pages are not a product website (a blog, a parked domain, a news site, a different company).
- description: 1 to 2 plain sentences on what it does and for whom.
- closenessReason: one plain sentence on why it is or is not close to the business we are helping.
- headline: their main promise, as written (value can equal the quote).
- targetAudience: who they say it is for, in a few words.
- features: up to 6 main features, short names, each with its own quote.
- pricing: summary in plain words ("Free plan. Paid plans from ₹499 a month."). entryPrice = the lowest paid price as a number, exactly as on the page. currency = ISO code (INR, USD, EUR, GBP). billingPeriod = month, year, one_time, usage or unknown. The quote must contain that price. If prices are not on the page, set everything to null.
- similarity to the business we are helping: problem 0-3, customer 0-3, features 0-2, price 0-1 (1 = similar price level), distribution 0-1 (1 = sells in the same market or channel).
- strengths: up to 3, compared with the business we are helping, each with proof from its own pages.
- weaknesses: up to 3. kind "stated" = a limit shown on their pages (quote it). kind "not_found" = something the business we are helping offers that these pages never mention; then use the page as sourceId and quote null.
- customerVoice: up to 4 things real users say, from the review results only, copied word for word. sentiment is "praise" or "complaint". Prefer complaints; they show gaps.

${PLAIN_WRITING}

JSON format:
{
  "isRealProduct": true,
  "description": "",
  "closenessReason": "",
  "headline": { "value": "", "sourceId": "S1", "quote": "" },
  "targetAudience": { "value": "", "sourceId": "S1", "quote": "" },
  "features": [ { "name": "", "sourceId": "S1", "quote": "" } ],
  "pricing": { "summary": "", "entryPrice": 0, "currency": "INR", "billingPeriod": "month", "hasFreePlan": false, "hasFreeTrial": false, "sourceId": "S2", "quote": "" },
  "similarity": { "problem": 0, "customer": 0, "features": 0, "price": 0, "distribution": 0 },
  "strengths": [ { "value": "", "sourceId": "S1", "quote": "" } ],
  "weaknesses": [ { "value": "", "kind": "stated", "sourceId": "S1", "quote": "" } ],
  "customerVoice": [ { "quote": "", "sentiment": "complaint", "sourceId": "S4" } ]
}`;
}
