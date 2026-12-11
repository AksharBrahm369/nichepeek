import { randomBytes } from "node:crypto";
import { generateJson, describeAiProvider } from "@/lib/ai";
import { PLAN_SYSTEM, planOutputSchema, planPrompt } from "@/lib/ai/prompts/plan";
import {
  CANDIDATES_SYSTEM,
  candidatesOutputSchema,
  candidatesPrompt,
  type CandidateOutput,
} from "@/lib/ai/prompts/candidates";
import {
  TEARDOWN_SYSTEM,
  teardownOutputSchema,
  teardownPrompt,
  type TeardownPage,
} from "@/lib/ai/prompts/teardown";
import { ANALYSIS_SYSTEM, analysisOutputSchema, analysisPrompt } from "@/lib/ai/prompts/analysis";
import type { Intake } from "@/lib/schemas/intake";
import {
  CHECK_RESULTS,
  COMPETITOR_TYPES,
  GAP_CALLS,
  GRID_VALUES,
  reportSchema,
  type AnalyzeStage,
  type Competitor,
  type CompetitorType,
  type Gap,
  type Report,
  type Source,
} from "@/lib/schemas/report";
import { searchWeb, type SearchResult } from "@/lib/search/tavily";
import { fetchPage } from "@/lib/sources/fetchPage";
import { mapWithLimit } from "@/lib/utils/concurrency";
import { todayIso } from "@/lib/utils/dates";
import { enforceEvidence } from "./evidence";
import { pickEnum, scorePriority, scoreSimilarity } from "./scoring";

const MAX_COMPETITORS = 6;
const MAX_SEARCH_RESULTS = 32;

/** Domains that list or review products. They are sources of names, never competitors themselves. */
const NOT_COMPETITOR_DOMAINS = [
  "g2.com", "capterra.com", "getapp.com", "softwareadvice.com", "trustradius.com", "producthunt.com",
  "alternativeto.net", "saasworthy.com", "sourceforge.net", "slashdot.org", "reddit.com", "quora.com",
  "medium.com", "youtube.com", "linkedin.com", "facebook.com", "instagram.com", "x.com", "twitter.com",
  "wikipedia.org", "forbes.com", "techradar.com", "play.google.com", "apps.apple.com", "github.com",
];

export type ProgressFn = (stage: AnalyzeStage, message: string) => void;

interface Candidate {
  name: string;
  productName: string;
  websiteUrl: string | null;
  type: CompetitorType;
  resultRefs: string[];
}

interface VerifiedCandidate extends Candidate {
  pages: TeardownPage[];
}

/** Collects sources and gives each a stable ID (S1, S2, ...). */
class SourceRegistry {
  private byUrl = new Map<string, Source>();

  add(source: Omit<Source, "id">): Source {
    const existing = this.byUrl.get(source.url);
    if (existing) return existing;
    const created = { ...source, id: `S${this.byUrl.size + 1}` };
    this.byUrl.set(source.url, created);
    return created;
  }

  all(): Source[] {
    return [...this.byUrl.values()];
  }
}

export async function runAnalysis(intake: Intake, progress: ProgressFn): Promise<Report> {
  const started = Date.now();
  const today = todayIso();
  const sources = new SourceRegistry();
  const excluded: Report["excluded"] = [];

  // 1. Plan the search.
  progress("plan", "Planning the search");
  const queries = await planQueries(intake);

  // 2. Search the market.
  progress("search", `Running ${queries.length} searches`);
  const results = await runSearches(queries);
  if (results.length === 0) {
    throw new Error("The web search returned no results. Try describing the business in different words.");
  }
  const refs = results.map((result, i) => ({ ref: `R${i + 1}`, result }));
  progress("search", `Found ${results.length} search results`);

  // 3. Pick likely competitors from the results.
  progress("candidates", "Picking likely competitors from the results");
  const candidates = await pickCandidates(intake, refs);
  if (candidates.length === 0) {
    throw new Error("No competitors could be identified from the search results.");
  }
  progress("candidates", `Shortlisted ${candidates.length}: ${candidates.map((c) => c.name).join(", ")}`);

  // 4. Verify each competitor on its own website.
  progress("verify", "Checking each competitor's own website");
  const verified = (
    await mapWithLimit(candidates, 3, async (candidate) => {
      const outcome = await verifyCandidate(candidate, refs, sources, today);
      if (!outcome.ok) {
        excluded.push({ name: candidate.name, url: candidate.websiteUrl, reason: outcome.reason });
        progress("verify", `Skipped ${candidate.name}: ${outcome.reason}`);
        return null;
      }
      progress("verify", `Verified ${candidate.name}`);
      return outcome.candidate;
    })
  ).filter((c): c is VerifiedCandidate => c !== null);

  if (verified.length === 0) {
    throw new Error("None of the competitors' websites could be read, so no facts could be verified.");
  }

  // 5. Tear down each verified competitor.
  progress("teardown", `Tearing down ${verified.length} competitors`);
  const competitors = (
    await mapWithLimit(verified, 3, async (candidate, index) => {
      try {
        const competitor = await teardown(intake, candidate, `C${index + 1}`);
        progress("teardown", `Finished ${candidate.name}`);
        return competitor;
      } catch (error) {
        console.error(`[teardown] ${candidate.name}`, error);
        excluded.push({ name: candidate.name, url: candidate.websiteUrl, reason: "The analysis of this competitor failed" });
        return null;
      }
    })
  ).filter((c): c is Competitor => c !== null);

  if (competitors.length === 0) {
    throw new Error("The competitor analysis failed. Please try again in a minute.");
  }
  competitors.sort((a, b) => b.similarity.total - a.similarity.total);

  // 6. Find gaps and decide what matters.
  progress("analysis", "Finding gaps and deciding what matters");
  const analysis = await generateJson({
    task: "analysis",
    system: ANALYSIS_SYSTEM,
    prompt: analysisPrompt(intake, competitors, sources.all()),
    schema: analysisOutputSchema,
    maxTokens: 10_000,
  });

  // 7. Assemble, score and enforce the evidence rule.
  progress("validate", "Checking every claim has a source");
  const ai = describeAiProvider();
  const draft: Report = {
    meta: {
      reportId: newReportId(today),
      schemaVersion: "1.0",
      isSample: false,
      createdAt: today,
      status: "final",
      provider: ai?.provider,
      model: ai?.model,
      durationMs: Date.now() - started,
    },
    intake,
    summary: analysis.summary,
    sources: sources.all(),
    competitors,
    excluded,
    featureGrid: buildFeatureGrid(analysis.featureGrid, competitors),
    gaps: buildGaps(analysis.gaps),
    moreImportantThanGaps: analysis.moreImportantThanGaps,
    answerToBiggestQuestion: { question: intake.biggestQuestion, ...analysis.answerToBiggestQuestion },
  };

  return reportSchema.parse(enforceEvidence(draft));
}

async function planQueries(intake: Intake): Promise<string[]> {
  const fallback = [
    `${intake.industry} tools for ${intake.targetCustomer}`,
    `best ${intake.industry} software ${intake.region}`,
    `${intake.problem.split(/[.,]/)[0]} solution`,
  ];

  let queries: string[];
  try {
    const plan = await generateJson({
      task: "plan",
      system: PLAN_SYSTEM,
      prompt: planPrompt(intake),
      schema: planOutputSchema,
      maxTokens: 1_500,
    });
    queries = plan.queries;
  } catch (error) {
    console.error("[plan] falling back to default queries", error);
    queries = fallback;
  }

  const fromKnown = intake.knownCompetitors.slice(0, 2).map((name) => `${name} alternatives`);
  return [...new Set([...queries, ...fromKnown].map((q) => q.trim()))].slice(0, 6);
}

async function runSearches(queries: string[]): Promise<SearchResult[]> {
  const batches = await mapWithLimit(queries, 3, async (query) => {
    try {
      return await searchWeb(query, 8);
    } catch (error) {
      console.error(`[search] "${query}"`, error);
      return [];
    }
  });

  const seen = new Set<string>();
  const unique: SearchResult[] = [];
  for (const result of batches.flat()) {
    if (seen.has(result.url)) continue;
    seen.add(result.url);
    unique.push(result);
  }
  return unique.slice(0, MAX_SEARCH_RESULTS);
}

async function pickCandidates(
  intake: Intake,
  refs: { ref: string; result: SearchResult }[],
): Promise<Candidate[]> {
  const output = await generateJson({
    task: "candidates",
    system: CANDIDATES_SYSTEM,
    prompt: candidatesPrompt(intake, refs),
    schema: candidatesOutputSchema,
    maxTokens: 3_000,
  });

  const ownHost = intake.websiteUrl ? hostOf(intake.websiteUrl) : null;
  const seenHosts = new Set<string>();
  const seenNames = new Set<string>();
  const picked: Candidate[] = [];
  let hasSubstitute = false;

  for (const raw of output.competitors) {
    const candidate = normalizeCandidate(raw);
    if (!candidate) continue;

    const nameKey = candidate.name.toLowerCase();
    if (seenNames.has(nameKey) || nameKey === intake.name.toLowerCase()) continue;

    if (candidate.type === "substitute") {
      if (hasSubstitute) continue;
      hasSubstitute = true;
    } else {
      if (!candidate.websiteUrl) continue;
      const host = hostOf(candidate.websiteUrl);
      if (host === ownHost || seenHosts.has(host)) continue;
      const domain = new URL(candidate.websiteUrl).hostname.replace(/^www\./, "").toLowerCase();
      if (NOT_COMPETITOR_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) continue;
      seenHosts.add(host);
    }

    seenNames.add(nameKey);
    picked.push(candidate);
    if (picked.length >= MAX_COMPETITORS) break;
  }
  return picked;
}

function normalizeCandidate(raw: CandidateOutput): Candidate | null {
  const type = pickEnum(raw.type, COMPETITOR_TYPES, "direct");
  let websiteUrl: string | null = null;

  if (raw.websiteUrl) {
    try {
      const url = new URL(/^https?:\/\//i.test(raw.websiteUrl) ? raw.websiteUrl : `https://${raw.websiteUrl}`);
      websiteUrl = `${url.protocol}//${url.host}/`;
    } catch {
      websiteUrl = null;
    }
  }

  if (type !== "substitute" && !websiteUrl) return null;
  return {
    name: raw.name.trim(),
    productName: (raw.productName || raw.name).trim(),
    websiteUrl: type === "substitute" ? null : websiteUrl,
    type,
    resultRefs: raw.resultRefs,
  };
}

type VerifyOutcome = { ok: true; candidate: VerifiedCandidate } | { ok: false; reason: string };

async function verifyCandidate(
  candidate: Candidate,
  refs: { ref: string; result: SearchResult }[],
  sources: SourceRegistry,
  checkedAt: string,
): Promise<VerifyOutcome> {
  // A substitute has no website; its evidence is the search results that mention it.
  if (candidate.type === "substitute") {
    const pages = refs
      .filter(({ ref }) => candidate.resultRefs.includes(ref))
      .slice(0, 3)
      .map(({ result }) => {
        const source = sources.add({
          url: result.url,
          title: result.title,
          sourceType: "search_result",
          checkedAt,
        });
        return { sourceId: source.id, url: result.url, text: `${result.title}\n${result.content}` };
      });
    return pages.length
      ? { ok: true, candidate: { ...candidate, pages } }
      : { ok: false, reason: "No search result supports it" };
  }

  const home = await fetchPage(candidate.websiteUrl!);
  if (!home.ok) return { ok: false, reason: home.reason };

  const pages: TeardownPage[] = [];
  const homeSource = sources.add({
    url: home.page.url,
    title: home.page.title,
    sourceType: "own_site",
    checkedAt,
    contentHash: home.page.contentHash,
  });
  pages.push({ sourceId: homeSource.id, url: home.page.url, text: home.page.text });

  if (home.page.pricingUrl) {
    const pricing = await fetchPage(home.page.pricingUrl);
    if (pricing.ok) {
      const pricingSource = sources.add({
        url: pricing.page.url,
        title: pricing.page.title,
        sourceType: "own_site",
        checkedAt,
        contentHash: pricing.page.contentHash,
      });
      pages.push({ sourceId: pricingSource.id, url: pricing.page.url, text: pricing.page.text });
    }
  }

  return { ok: true, candidate: { ...candidate, pages } };
}

async function teardown(intake: Intake, candidate: VerifiedCandidate, id: string): Promise<Competitor> {
  const output = await generateJson({
    task: "teardown",
    system: TEARDOWN_SYSTEM,
    prompt: teardownPrompt(intake, candidate, candidate.pages),
    schema: teardownOutputSchema,
    maxTokens: 4_000,
  });

  // A competitor's facts may only cite that competitor's own material.
  const allowed = new Set(candidate.pages.map((p) => p.sourceId));
  const own = (ids: string[]) => ids.filter((sid) => allowed.has(sid));

  return {
    id,
    name: candidate.name,
    productName: output.productName?.trim() || candidate.productName,
    websiteUrl: candidate.websiteUrl,
    type: candidate.type,
    description: output.description,
    positioningLine: { ...output.positioningLine, sourceIds: own(output.positioningLine.sourceIds) },
    targetAudience: { ...output.targetAudience, sourceIds: own(output.targetAudience.sourceIds) },
    mainFeatures: { ...output.mainFeatures, sourceIds: own(output.mainFeatures.sourceIds) },
    pricing: { ...output.pricing, sourceIds: own(output.pricing.sourceIds) },
    similarity: scoreSimilarity(output.similarity),
    strengths: output.strengths.slice(0, 3).map((s) => ({ ...s, sourceIds: own(s.sourceIds) })),
    weaknesses: output.weaknesses.slice(0, 3).map((w) => ({ ...w, sourceIds: own(w.sourceIds) })),
    status: "verified",
  };
}

function buildFeatureGrid(
  grid: { features: string[]; rows: { competitorId: string; values: Record<string, string> }[] },
  competitors: Competitor[],
): Report["featureGrid"] {
  const features = [...new Set(grid.features.map((f) => f.trim()).filter(Boolean))].slice(0, 8);
  const valuesFor = (raw: Record<string, string> | undefined) =>
    Object.fromEntries(features.map((f) => [f, pickEnum(raw?.[f], GRID_VALUES, "unknown")]));
  const rowFor = (key: string) => grid.rows.find((r) => r.competitorId.toLowerCase() === key.toLowerCase());

  return {
    features,
    rows: [
      { subject: "self", values: valuesFor(rowFor("self")?.values) },
      ...competitors.map((c) => ({
        subject: "competitor" as const,
        competitorId: c.id,
        values: valuesFor(rowFor(c.id)?.values),
        sourceIds: [
          ...new Set([
            ...c.mainFeatures.sourceIds,
            ...c.pricing.sourceIds,
            ...c.positioningLine.sourceIds,
          ]),
        ],
      })),
    ],
  };
}

const CALL_ORDER = { fix_now: 0, leapfrog: 1, add_next: 2, ignore: 3 } as const;

function buildGaps(raw: { title: string; description: string; evidenceSourceIds: string[]; checks: Record<string, string>; priority: { pain: number; rivalsWeakness: number; hardToCopy: number; fit: number }; call: string; reason: string }[]): Gap[] {
  return raw
    .map((g) => ({
      id: "",
      title: g.title,
      description: g.description,
      evidenceSourceIds: g.evidenceSourceIds,
      checks: {
        demand: pickEnum(g.checks.demand, CHECK_RESULTS, "unknown"),
        competitorFailure: pickEnum(g.checks.competitorFailure, CHECK_RESULTS, "unknown"),
        revenueLink: pickEnum(g.checks.revenueLink, CHECK_RESULTS, "unknown"),
        buildEffortAndFit: pickEnum(g.checks.buildEffortAndFit, CHECK_RESULTS, "unknown"),
        copyRisk: pickEnum(g.checks.copyRisk, CHECK_RESULTS, "unknown"),
      },
      priority: scorePriority(g.priority),
      call: pickEnum(g.call, GAP_CALLS, "add_next"),
      reason: g.reason,
    }))
    .sort((a, b) => CALL_ORDER[a.call] - CALL_ORDER[b.call] || b.priority.score - a.priority.score)
    .map((g, i) => ({ ...g, id: `G${i + 1}` }));
}

/** Host including any port, without "www.", so two products on one domain are treated as one. */
function hostOf(url: string): string {
  return new URL(url).host.replace(/^www\./, "").toLowerCase();
}

function newReportId(today: string): string {
  return `NP-${today.replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
}
