import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import type { SearchResult } from "@/lib/search/tavily";
import { describeIntake } from "./shared";

export const candidatesOutputSchema = z.object({
  competitors: z
    .array(
      z.object({
        name: z.string().min(1),
        productName: z.string().optional(),
        websiteUrl: z.string().nullable().optional(),
        type: z.string(),
        resultRefs: z.array(z.string()).default([]),
        reason: z.string().optional(),
      }),
    )
    .max(10),
});

export type CandidateOutput = z.infer<typeof candidatesOutputSchema>["competitors"][number];

export const CANDIDATES_SYSTEM =
  "TASK: candidates. You pick real competitors from web search results. You never invent a product.";

export function candidatesPrompt(intake: Intake, results: { ref: string; result: SearchResult }[]): string {
  const list = results
    .map(({ ref, result }) => `[${ref}] ${result.title}\n${result.url}\n${result.content}`)
    .join("\n\n");

  return `Business:
${describeIntake(intake)}

Search results:
${list}

Pick up to 6 competitors of this business.
Rules:
- Each competitor must be named in the search results above, or be one the owner already knows.
- List the product itself, not an article, list, directory or review site (for example, not G2, Capterra, a blog post or a "top 10" page).
- websiteUrl is the product's own homepage (root domain, like https://example.com). Use null only for a substitute with no website.
- type is one of: direct, indirect, incumbent, open_source, substitute.
  direct = same problem, same customers. indirect = same problem, different approach or customer.
  incumbent = big general tool that also covers this. substitute = how people cope without a product (spreadsheets, WhatsApp, hiring someone).
- Include at most one substitute, and only if the results show people using it.
- resultRefs lists the [R#] references where this competitor appears.
- Do not include ${intake.name} itself${intake.websiteUrl ? ` or ${intake.websiteUrl}` : ""}.

JSON format:
{ "competitors": [ { "name": "", "productName": "", "websiteUrl": "https://...", "type": "direct", "resultRefs": ["R1"], "reason": "" } ] }`;
}
