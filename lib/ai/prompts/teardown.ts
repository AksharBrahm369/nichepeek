import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import { describeIntake } from "./shared";

const claim = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ value: value.nullable().default(null), sourceIds: z.array(z.string()).default([]) });

const score = z.coerce.number().default(0);

export const teardownOutputSchema = z.object({
  productName: z.string().nullable().optional(),
  description: z.string().min(1),
  positioningLine: claim(z.string()),
  targetAudience: claim(z.string()),
  mainFeatures: claim(z.array(z.string())),
  pricing: z.object({
    value: z.string().nullable().default(null),
    entryPriceMonthly: z.coerce.number().nullable().default(null),
    currency: z.string().nullable().default(null),
    hasFreePlan: z.boolean().nullable().default(null),
    sourceIds: z.array(z.string()).default([]),
  }),
  similarity: z.object({
    problem: score,
    customer: score,
    features: score,
    price: score,
    distribution: score,
  }),
  strengths: z.array(z.object({ value: z.string(), sourceIds: z.array(z.string()).default([]) })).default([]),
  weaknesses: z.array(z.object({ value: z.string(), sourceIds: z.array(z.string()).default([]) })).default([]),
});

export type TeardownOutput = z.infer<typeof teardownOutputSchema>;

export const TEARDOWN_SYSTEM =
  "TASK: teardown. You extract verified facts about one competitor from its own web pages.";

export interface TeardownPage {
  sourceId: string;
  url: string;
  text: string;
}

export function teardownPrompt(
  intake: Intake,
  competitor: { name: string; type: string },
  pages: TeardownPage[],
): string {
  const material = pages
    .map((p) => `=== Source ${p.sourceId} (${p.url}) ===\n${p.text}`)
    .join("\n\n");

  return `The business we are analysing for:
${describeIntake(intake)}

Competitor: ${competitor.name} (type: ${competitor.type})

Material:
${material}

Extract facts about ${competitor.name} from the material only.
Rules:
- Every fact lists the source IDs it came from (for example ["S3"]). If a fact is not in the material, set value to null and sourceIds to [].
- positioningLine: their main headline, copied word for word from the material.
- description: 1 to 2 sentences in your own words about what the product does.
- mainFeatures: 3 to 6 short feature names.
- pricing.value: the entry price and plan model in plain words (for example "Free plan, paid from $12 a month"). entryPriceMonthly is the lowest paid monthly price as a number, in the currency on the page. Never estimate a price.
- strengths and weaknesses: 1 to 3 each, compared with the business above, each backed by source IDs. A weakness can be something missing from their pages, such as no free plan or no feature for the business's target customer.
- similarity to the business above: problem 0-3, customer 0-3, features 0-2, price 0-1 (1 = similar price band), distribution 0-1 (1 = same sales channel or market).
- Never state revenue, user counts or funding.

JSON format:
{
  "productName": "",
  "description": "",
  "positioningLine": { "value": "", "sourceIds": [] },
  "targetAudience": { "value": "", "sourceIds": [] },
  "mainFeatures": { "value": [""], "sourceIds": [] },
  "pricing": { "value": "", "entryPriceMonthly": 0, "currency": "", "hasFreePlan": false, "sourceIds": [] },
  "similarity": { "problem": 0, "customer": 0, "features": 0, "price": 0, "distribution": 0 },
  "strengths": [ { "value": "", "sourceIds": [] } ],
  "weaknesses": [ { "value": "", "sourceIds": [] } ]
}`;
}
