import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import { describeIntake } from "./shared";

export const planOutputSchema = z.object({
  queries: z.array(z.string().min(3)).min(2).max(6),
});

export const PLAN_SYSTEM =
  "TASK: plan. You write web search queries that find the products a business competes with.";

export function planPrompt(intake: Intake): string {
  return `Business:
${describeIntake(intake)}

Write 4 short web search queries (3 to 8 words each) that would find this business's competitors:
- products that solve the same problem for the same customers
- popular alternatives and tools in this category in ${intake.region}
- how the target customers solve this problem today (substitutes)
Do not include the business's own name unless it is already launched with a website.

JSON format:
{ "queries": ["...", "..."] }`;
}
