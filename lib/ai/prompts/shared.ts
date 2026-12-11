import type { Intake } from "@/lib/schemas/intake";
import { STAGE_LABELS } from "@/lib/schemas/intake";

export const ANALYST_ROLE =
  "You are a careful competitor analyst. You only state facts that appear in the material you are given. When something is not in the material, you say it is unknown instead of guessing.";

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
