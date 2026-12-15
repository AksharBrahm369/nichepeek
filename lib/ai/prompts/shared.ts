import type { Intake } from "@/lib/schemas/intake";
import { STAGE_LABELS } from "@/lib/schemas/intake";

export const PLAIN_WRITING = `Write for a small business owner with no business or tech training.
- Short sentences. Everyday words. One idea per sentence.
- No jargon: never write leverage, synergy, USP, value proposition, TAM, ecosystem, robust, seamless, cutting-edge, best-in-class.
- Be specific: name the competitor, the price, the feature.
- Write like a sharp friend giving advice, not a brochure. No filler openers ("In today's fast-paced world"), no "it's worth noting", no "navigate the landscape", no "unlock", "empower", "streamline", "game-changer". Avoid em dashes and tidy lists of three.
- Give a direct opinion and a concrete next step instead of hedging.
- Never invent numbers, customers, revenue or user counts.`;

export function describeIntake(intake: Intake): string {
  return [
    `Name: ${intake.name}`,
    `Field: ${intake.industry}`,
    `What it does: ${intake.whatItDoes}`,
    `Problem it solves: ${intake.problem}`,
    `Target customer: ${intake.targetCustomer}`,
    `Stage: ${STAGE_LABELS[intake.stage]}`,
    `Region: ${intake.region}`,
    `Price: ${intake.pricing}`,
    `Main features: ${intake.mainFeatures.join(", ")}`,
    `Website: ${intake.websiteUrl ?? "none"}`,
    `Competitors the owner already knows: ${intake.knownCompetitors.join(", ") || "none"}`,
    `Owner's biggest question: ${intake.biggestQuestion}`,
  ].join("\n");
}
