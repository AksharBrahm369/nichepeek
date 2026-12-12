import { z } from "zod";

export const STAGES = ["idea", "building", "launched"] as const;

export const STAGE_LABELS: Record<(typeof STAGES)[number], string> = {
  idea: "Just an idea",
  building: "Building it",
  launched: "Already launched",
};

const requiredText = (label: string, max = 300) =>
  z
    .string()
    .trim()
    .min(2, `${label} is required`)
    .max(max, `${label} must be under ${max} characters`);

/**
 * The intake form. Every user answers the same 13 questions, in the same order.
 * List answers (features, known competitors) arrive as free text and are split by `toIntake`.
 */
export const intakeFormSchema = z.object({
  name: requiredText("Name", 80),
  industry: requiredText("Field or industry", 120),
  whatItDoes: requiredText("What it does", 400),
  problem: requiredText("The problem it solves", 400),
  targetCustomer: requiredText("Target customer", 200),
  stage: z.enum(STAGES, { message: "Choose a stage" }),
  region: requiredText("Country or region", 80),
  pricing: requiredText("Price", 160),
  mainFeatures: requiredText("Main features", 400),
  websiteUrl: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || isLikelyUrl(v), "Enter a valid link, like example.com"),
  knownCompetitors: z.string().trim().max(300),
  biggestQuestion: requiredText("Your biggest question", 400),
  email: z.string().trim().email("Enter a valid email"),
});

export type IntakeForm = z.infer<typeof intakeFormSchema>;

export type Intake = Omit<IntakeForm, "mainFeatures" | "knownCompetitors" | "websiteUrl"> & {
  mainFeatures: string[];
  knownCompetitors: string[];
  websiteUrl: string | null;
};

export const EMPTY_INTAKE_FORM: IntakeForm = {
  name: "",
  industry: "",
  whatItDoes: "",
  problem: "",
  targetCustomer: "",
  stage: "idea",
  region: "",
  pricing: "",
  mainFeatures: "",
  websiteUrl: "",
  knownCompetitors: "",
  biggestQuestion: "",
  email: "",
};

/** Converts validated form answers into the shape the analysis uses. */
export function toIntake(form: IntakeForm): Intake {
  return {
    ...form,
    mainFeatures: splitList(form.mainFeatures).slice(0, 8),
    knownCompetitors: splitList(form.knownCompetitors).slice(0, 5),
    websiteUrl: form.websiteUrl ? normalizeUrl(form.websiteUrl) : null,
  };
}

export function splitList(text: string): string[] {
  return text
    .split(/[,\n;]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function normalizeUrl(value: string): string {
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return new URL(withScheme).toString();
}

function isLikelyUrl(value: string): boolean {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.includes(".");
  } catch {
    return false;
  }
}
