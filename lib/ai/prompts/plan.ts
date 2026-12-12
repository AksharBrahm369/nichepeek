import { z } from "zod";
import type { Intake } from "@/lib/schemas/intake";
import { describeIntake } from "./shared";

export const planOutputSchema = z.object({
  queries: z.array(z.string().min(3)).min(3).max(7),
  countryCode: z.string().nullable().default(null),
});

export const PLAN_SYSTEM =
  "TASK: plan. You write Google searches that find every product a business competes with.";

export function planPrompt(intake: Intake): string {
  return `Business:
${describeIntake(intake)}

Write 6 Google searches (3 to 8 words each), the way a customer would search, that together find this business's competitors:
1. the product category, as a customer would name it ("invoice reminder app")
2. the category for this exact customer ("invoice software for freelancers")
3. "best ... in ${intake.region}" or "top ... ${intake.region}"
4. the problem in the customer's words ("how to get clients to pay on time")
5. alternatives to the best-known product in this category
6. how people solve it without a product (spreadsheet, WhatsApp, an agency, a person)
Do not use the business's own name.

countryCode is the two-letter Google country code for "${intake.region}" (for example "in" for India, "us" for the United States, "gb" for the United Kingdom), or null if it is worldwide.

JSON format:
{ "queries": ["..."], "countryCode": "in" }`;
}
