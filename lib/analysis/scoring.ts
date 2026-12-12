import type { Similarity, SimilarityBand } from "@/lib/schemas/report";

export interface SimilarityParts {
  problem: number;
  customer: number;
  features: number;
  price: number;
  distribution: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(Number.isFinite(value) ? value : min)));

export function similarityBand(total: number): SimilarityBand {
  if (total >= 8) return "direct_threat";
  if (total >= 5) return "partial_overlap";
  return "low_overlap";
}

/** Clamps each part to its allowed range and computes the total ourselves, never trusting AI arithmetic. */
export function scoreSimilarity(parts: SimilarityParts): Similarity {
  const scored = {
    problem: clamp(parts.problem, 0, 3),
    customer: clamp(parts.customer, 0, 3),
    features: clamp(parts.features, 0, 2),
    price: clamp(parts.price, 0, 1),
    distribution: clamp(parts.distribution, 0, 1),
  };
  const total =
    scored.problem + scored.customer + scored.features + scored.price + scored.distribution;
  return { ...scored, total, band: similarityBand(total) };
}

export interface PriorityParts {
  pain: number;
  rivalsWeakness: number;
  hardToCopy: number;
  fit: number;
}

/** Priority = Pain × Rivals' weakness × Hard to copy × Fit, each 1 to 5. */
export function scorePriority(parts: PriorityParts) {
  const scored = {
    pain: clamp(parts.pain, 1, 5),
    rivalsWeakness: clamp(parts.rivalsWeakness, 1, 5),
    hardToCopy: clamp(parts.hardToCopy, 1, 5),
    fit: clamp(parts.fit, 1, 5),
  };
  const score = scored.pain * scored.rivalsWeakness * scored.hardToCopy * scored.fit;
  return { ...scored, score, level: priorityLevel(score) };
}

/** Maps free text from the model onto one of the allowed values. */
export function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  const normalized = String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  return (allowed as readonly string[]).includes(normalized) ? (normalized as T) : fallback;
}

/** Turns the 1-625 priority score into words people understand. */
export function priorityLevel(score: number): "high" | "medium" | "low" {
  if (score >= 200) return "high";
  if (score >= 60) return "medium";
  return "low";
}

/** Converts an entry price into a monthly figure so competitors can be compared. */
export function toMonthly(price: number | null, period: string): number | null {
  if (price === null || !Number.isFinite(price)) return null;
  if (period === "month") return price;
  if (period === "year") return Math.round((price / 12) * 100) / 100;
  return null;
}
