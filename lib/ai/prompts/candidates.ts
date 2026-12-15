import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import type { SearchResult } from "@/lib/search";
import { describeIntake } from "./shared";

export const candidatesOutputSchema = z.object({
  competitors: z
    .array(
      z.object({
        name: z.string().min(1),
        websiteUrl: z.string().nullable().optional(),
        type: z.string(),
        resultRefs: z.array(z.string()).default([]),
        mentions: z.coerce.number().default(1),
      }),
    )
    .max(8),
});

export type CandidateOutput = z.infer<typeof candidatesOutputSchema>["competitors"][number];

export const CANDIDATES_SYSTEM =
  "TASK: candidates. You pick real competing products out of Google results. You never invent a product.";

export function candidatesPrompt(intake: Intake, results: { ref: string; result: SearchResult }[]): string {
  const list = results.slice(0, 25).map(({ ref, result }) => `[${ref}] ${result.title}\n${result.url}\n${result.content.slice(0, 200)}`).join("\n\n");

  return `Business:
${describeIntake(intake)}

Google results:
${list}

List up to 8 products that this business's customers would compare it with, most relevant first.
Rules:
- Only products that are named in the results above, or that the owner already knows.
- The product itself, never a list article, directory, marketplace listing or review site (not G2, Capterra, a blog, a "top 10" page, a YouTube video).
- name: the product's brand name exactly as written in the results.
- websiteUrl: the product's own homepage if a result shows it, otherwise null. Never guess a domain.
- type: direct (same problem, same customers), indirect (same problem, different approach or customer), incumbent (a big general tool that also does this), open_source, or substitute (how people cope without a product: spreadsheets, WhatsApp, hiring someone).
- At most one substitute, and only if the results show people doing it.
- resultRefs: every [R#] where it appears. mentions: how many results mention it.
- Leave out ${intake.name}${intake.websiteUrl ? ` (${intake.websiteUrl})` : ""}.

JSON format:
Return one compact JSON object on a single line. Do not use markdown or trailing commas.
{ "competitors": [ { "name": "", "websiteUrl": null, "type": "direct", "resultRefs": ["R1"], "mentions": 1 } ] }`;
}
