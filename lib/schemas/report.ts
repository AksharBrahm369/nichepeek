import { z } from "zod";
import { STAGES } from "./intake";

export const COMPETITOR_TYPES = ["direct", "indirect", "incumbent", "open_source", "substitute"] as const;
export const GRID_VALUES = ["strong", "partial", "weak", "missing", "unknown"] as const;
export const GAP_CALLS = ["fix_now", "add_next", "leapfrog", "ignore"] as const;
export const CHECK_RESULTS = ["pass", "partial", "fail", "low", "medium", "high", "unknown"] as const;
export const SIMILARITY_BANDS = ["direct_threat", "partial_overlap", "low_overlap"] as const;
export const SOURCE_TYPES = ["own_site", "search_result", "community", "review_site", "article"] as const;

const sourceIds = z.array(z.string());

/** A single fact plus the sources that prove it. `value: null` means it could not be verified. */
const claim = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ value: value.nullable(), sourceIds });

export const sourceSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string(),
  sourceType: z.enum(SOURCE_TYPES),
  checkedAt: z.string(),
  contentHash: z.string().optional(),
});

export const similaritySchema = z.object({
  problem: z.number().min(0).max(3),
  customer: z.number().min(0).max(3),
  features: z.number().min(0).max(2),
  price: z.number().min(0).max(1),
  distribution: z.number().min(0).max(1),
  total: z.number().min(0).max(10),
  band: z.enum(SIMILARITY_BANDS),
});

export const competitorSchema = z.object({
  id: z.string(),
  name: z.string(),
  productName: z.string(),
  websiteUrl: z.string().nullable(),
  type: z.enum(COMPETITOR_TYPES),
  description: z.string(),
  positioningLine: claim(z.string()),
  targetAudience: claim(z.string()),
  mainFeatures: claim(z.array(z.string())),
  pricing: z.object({
    value: z.string().nullable(),
    entryPriceMonthly: z.number().nullable(),
    currency: z.string().nullable(),
    hasFreePlan: z.boolean().nullable(),
    sourceIds,
  }),
  similarity: similaritySchema,
  strengths: z.array(z.object({ value: z.string(), sourceIds })),
  weaknesses: z.array(z.object({ value: z.string(), sourceIds })),
  status: z.literal("verified"),
});

export const featureGridSchema = z.object({
  features: z.array(z.string()),
  rows: z.array(
    z.object({
      subject: z.enum(["self", "competitor"]),
      competitorId: z.string().optional(),
      values: z.record(z.string(), z.enum(GRID_VALUES)),
      sourceIds: sourceIds.optional(),
    }),
  ),
});

export const gapSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  evidenceSourceIds: sourceIds,
  checks: z.object({
    demand: z.enum(CHECK_RESULTS),
    competitorFailure: z.enum(CHECK_RESULTS),
    revenueLink: z.enum(CHECK_RESULTS),
    buildEffortAndFit: z.enum(CHECK_RESULTS),
    copyRisk: z.enum(CHECK_RESULTS),
  }),
  priority: z.object({
    pain: z.number().min(1).max(5),
    rivalsWeakness: z.number().min(1).max(5),
    hardToCopy: z.number().min(1).max(5),
    fit: z.number().min(1).max(5),
    score: z.number(),
  }),
  call: z.enum(GAP_CALLS),
  reason: z.string(),
});

export const reportSchema = z.object({
  meta: z.object({
    reportId: z.string(),
    schemaVersion: z.string(),
    isSample: z.boolean(),
    note: z.string().optional(),
    createdAt: z.string(),
    status: z.enum(["final"]),
    provider: z.string().optional(),
    model: z.string().optional(),
    durationMs: z.number().optional(),
  }),
  intake: z.object({
    name: z.string(),
    industry: z.string(),
    whatItDoes: z.string(),
    problem: z.string(),
    targetCustomer: z.string(),
    stage: z.enum(STAGES),
    region: z.string(),
    pricing: z.string(),
    mainFeatures: z.array(z.string()),
    websiteUrl: z.string().nullable(),
    knownCompetitors: z.array(z.string()),
    biggestQuestion: z.string(),
    email: z.string(),
  }),
  summary: z.string(),
  sources: z.array(sourceSchema),
  competitors: z.array(competitorSchema),
  excluded: z.array(z.object({ name: z.string(), url: z.string().nullable(), reason: z.string() })),
  featureGrid: featureGridSchema,
  gaps: z.array(gapSchema),
  moreImportantThanGaps: z.array(
    z.object({ topic: z.string(), point: z.string(), sourceIds }),
  ),
  answerToBiggestQuestion: z.object({ question: z.string(), answer: z.string(), sourceIds }),
});

export type Source = z.infer<typeof sourceSchema>;
export type Similarity = z.infer<typeof similaritySchema>;
export type Competitor = z.infer<typeof competitorSchema>;
export type FeatureGrid = z.infer<typeof featureGridSchema>;
export type Gap = z.infer<typeof gapSchema>;
export type Report = z.infer<typeof reportSchema>;
export type CompetitorType = (typeof COMPETITOR_TYPES)[number];
export type GridValue = (typeof GRID_VALUES)[number];
export type GapCall = (typeof GAP_CALLS)[number];
export type SimilarityBand = (typeof SIMILARITY_BANDS)[number];

/** Streamed from /api/analyze, one JSON object per line. */
export type AnalyzeEvent =
  | { type: "progress"; stage: AnalyzeStage; message: string }
  | { type: "result"; report: Report }
  | { type: "error"; message: string };

export const ANALYZE_STAGES = [
  "plan",
  "search",
  "candidates",
  "verify",
  "teardown",
  "analysis",
  "validate",
] as const;

export type AnalyzeStage = (typeof ANALYZE_STAGES)[number];

export const STAGE_TEXT: Record<AnalyzeStage, string> = {
  plan: "Planning the search",
  search: "Searching the market",
  candidates: "Picking likely competitors",
  verify: "Checking each competitor's own website",
  teardown: "Tearing down each competitor",
  analysis: "Finding gaps and deciding what matters",
  validate: "Checking every claim has a source",
};
