import type { CompetitorType, GapCall, GridValue, SimilarityBand } from "@/lib/schemas/report";

export const TYPE_LABELS: Record<CompetitorType, string> = {
  direct: "Direct",
  indirect: "Indirect",
  incumbent: "Incumbent",
  open_source: "Open source",
  substitute: "Substitute",
};

export const BAND_LABELS: Record<SimilarityBand, string> = {
  direct_threat: "Direct threat",
  partial_overlap: "Partial overlap",
  low_overlap: "Low overlap",
};

export const BAND_STYLES: Record<SimilarityBand, { bar: string; text: string }> = {
  direct_threat: { bar: "bg-rose-400", text: "text-rose-300" },
  partial_overlap: { bar: "bg-amber-400", text: "text-amber-300" },
  low_overlap: { bar: "bg-slate-400", text: "text-slate-300" },
};

export const CALL_LABELS: Record<GapCall, string> = {
  fix_now: "Fix now",
  add_next: "Add next",
  leapfrog: "Leapfrog",
  ignore: "Ignore",
};

export const CALL_STYLES: Record<GapCall, string> = {
  fix_now: "bg-rose-500/15 text-rose-200 ring-rose-400/40",
  leapfrog: "bg-violet-500/15 text-violet-200 ring-violet-400/40",
  add_next: "bg-amber-500/15 text-amber-200 ring-amber-400/40",
  ignore: "bg-slate-500/15 text-slate-300 ring-slate-400/40",
};

export const GRID_STYLES: Record<GridValue, string> = {
  strong: "bg-emerald-500/15 text-emerald-200",
  partial: "bg-amber-500/15 text-amber-200",
  weak: "bg-orange-500/15 text-orange-200",
  missing: "bg-rose-500/15 text-rose-200",
  unknown: "bg-slate-500/10 text-slate-400",
};

export const CHECK_LABELS = {
  demand: "Demand",
  competitorFailure: "Rivals fail",
  revenueLink: "Revenue link",
  buildEffortAndFit: "Effort and fit",
  copyRisk: "Copy risk",
} as const;
