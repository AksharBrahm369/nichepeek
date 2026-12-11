import type { CompetitorType, GapCall, GridValue, PriorityLevel, SimilarityBand, Similarity } from "@/lib/schemas/report";

export const TYPE_LABELS: Record<CompetitorType, string> = {
  direct: "Direct competitor",
  indirect: "Indirect competitor",
  incumbent: "Big all-in-one tool",
  open_source: "Free open-source tool",
  substitute: "Do-it-yourself option",
};

export const BAND_LABELS: Record<SimilarityBand, string> = {
  direct_threat: "Very close to you",
  partial_overlap: "Somewhat close",
  low_overlap: "Not very close",
};

export const BAND_COLORS: Record<SimilarityBand, string> = {
  direct_threat: "var(--risk)",
  partial_overlap: "var(--caution)",
  low_overlap: "#7b8496",
};

export const CALL_LABELS: Record<GapCall, string> = {
  fix_now: "Do this now",
  leapfrog: "Do it better than them",
  add_next: "Do it later",
  ignore: "Skip for now",
};

export const CALL_HINTS: Record<GapCall, string> = {
  fix_now: "Customers want these, rivals fall short, and they fit you.",
  leapfrog: "Rivals may catch up on the basics, so aim to be clearly better.",
  add_next: "Worth doing once the first items are done.",
  ignore: "Not worth your time right now, and here is why.",
};

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  high: "High priority",
  medium: "Medium priority",
  low: "Low priority",
};

export const GRID_LABELS: Record<GridValue, { symbol: string; text: string; color: string }> = {
  strong: { symbol: "●", text: "Does it well", color: "var(--good)" },
  partial: { symbol: "◐", text: "Partly", color: "var(--caution)" },
  weak: { symbol: "○", text: "Does it poorly", color: "var(--caution)" },
  missing: { symbol: "✕", text: "Doesn't have it", color: "var(--risk)" },
  unknown: { symbol: "?", text: "Not stated", color: "#8a93a6" },
};

export const CHECK_LABELS = {
  demand: "People want this",
  competitorFailure: "Rivals do it badly",
  revenueLink: "Helps you earn",
  buildEffortAndFit: "Fits what you can build",
  copyRisk: "Easy for rivals to copy",
} as const;

export const CHECK_VALUE_LABELS: Record<string, string> = {
  pass: "Yes",
  partial: "Partly",
  fail: "No",
  low: "Low",
  medium: "Medium",
  high: "High",
  unknown: "Not sure",
};

export const SIMILARITY_PARTS: { key: keyof Omit<Similarity, "total" | "band">; label: string; max: number }[] = [
  { key: "problem", label: "Solves the same problem", max: 3 },
  { key: "customer", label: "Sells to the same people", max: 3 },
  { key: "features", label: "Offers the same features", max: 2 },
  { key: "price", label: "Charges about the same", max: 1 },
  { key: "distribution", label: "Sells in the same place", max: 1 },
];

export const SOURCE_TYPE_LABELS: Record<string, string> = {
  own_site: "Competitor's own website",
  search_result: "Google result",
  community: "Forum discussion",
  review_site: "Review site",
  article: "Article",
};
