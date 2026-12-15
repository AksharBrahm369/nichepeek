import { randomBytes } from "node:crypto";
import { describeAiProvider, generateJson } from "@/lib/ai";
import { ANALYSIS_SYSTEM, analysisOutputSchema, analysisPrompt } from "@/lib/ai/prompts/analysis";
import type { Intake } from "@/lib/schemas/intake";
import { reportSchema, type AnalyzeStage, type Competitor, type Report } from "@/lib/schemas/report";
import { SearchClient, searchProviderName } from "@/lib/search";
import { mapWithLimit } from "@/lib/utils/concurrency";
import { todayIso } from "@/lib/utils/dates";
import { buildFeatureGrid, buildGaps } from "./assemble";
import { pickCandidates, planSearch, runDiscovery } from "./discover";
import { enforceEvidence } from "./evidence";
import { SourceRegistry } from "./registry";
import { researchCompetitor } from "./research";
import { minimalCompetitor, NotAProductError, teardownCompetitor } from "./teardown";

const MAX_IN_REPORT = 5;

export interface Reporter {
  progress: (stage: AnalyzeStage, message: string) => void;
  found: (name: string, url: string | null) => void;
}

export async function runAnalysis(intake: Intake, reporter: Reporter): Promise<Report> {
  const started = Date.now();
  const today = todayIso();
  const sources = new SourceRegistry();
  const search = new SearchClient();
  const excluded: Report["excluded"] = [];
  const exclude = (name: string, url: string | null, reason: string) => {
    excluded.push({ name, url, reason });
    reporter.progress("verify", `Left out ${name}: ${reason.toLowerCase()}`);
  };

  // 1. Decide what to search for.
  reporter.progress("plan", "Working out what your customers would search for");
  const plan = await planSearch(intake);

  // 2. Search Google.
  reporter.progress("search", `Running ${plan.queries.length} searches`);
  const results = await runDiscovery(search, plan);
  if (results.length === 0) {
    throw new Error("The search returned nothing. Try describing the business in other words.");
  }
  reporter.progress("search", `Read ${results.length} search results`);

  // 3. Pick real competitors out of the results.
  reporter.progress("candidates", "Picking out real competitors");
  const discovery = results.map((result, i) => ({ ref: `R${i + 1}`, result }));
  const candidates = await pickCandidates(intake, discovery);
  if (candidates.length === 0) throw new Error("No competing products were named in the search results.");
  reporter.progress("candidates", `Found ${candidates.length} possible competitors`);

  // 4 and 5. Confirm each one on its own website, read its pages and reviews, then record the facts.
  reporter.progress("verify", "Opening each competitor's own website");
  const ctx = {
    search, sources, country: plan.country, checkedAt: today, discovery,
    skipReviews: () => Date.now() - started >= 150_000,
    onDecision: (message: string) => reporter.progress("teardown", message),
  };
  const maxCandidates = readCompetitorBudget();
  const analysed = await mapWithLimit(candidates.slice(0, maxCandidates), 3, async (candidate) => {
    if (Date.now() - started >= 210_000) {
      exclude(candidate.name, candidate.suggestedUrl, "Timed out before it could be researched");
      reporter.progress("verify", "Stopping new competitor research to finish the report");
      return null;
    }
    const research = await researchCompetitor(candidate, ctx);
    if (!research.ok) {
      exclude(candidate.name, candidate.suggestedUrl, research.reason);
      return null;
    }
    reporter.found(candidate.name, research.competitor.websiteUrl);
    reporter.progress("teardown", `Reading ${candidate.name}'s pages and reviews`);
    try {
      return await teardownCompetitor(intake, research.competitor, "");
    } catch (error) {
      if (!(error instanceof NotAProductError)) console.error(`[teardown] ${candidate.name}`, error);
      if (error instanceof NotAProductError) {
        exclude(candidate.name, research.competitor.websiteUrl, "Its website is not a product page");
        return null;
      }
      reporter.progress("teardown", `AI busy; keeping verified details for ${candidate.name}`);
      return minimalCompetitor(research.competitor, "");
    }
  });

  const competitors = analysed
    .filter((c): c is Competitor => c !== null)
    .sort((a, b) => b.similarity.total - a.similarity.total)
    .slice(0, MAX_IN_REPORT)
    .map((c, i) => ({ ...c, id: `C${i + 1}` }));

  if (competitors.length === 0) {
    throw new Error("None of the competitors could be confirmed on their own websites, so there is nothing reliable to report.");
  }

  // 6. Find what they miss and what to do.
  reporter.progress("analysis", "Comparing them with you and finding what they miss");
  const analysis = await generateJson({
    task: "analysis",
    system: ANALYSIS_SYSTEM,
    prompt: analysisPrompt(intake, competitors, sources.all()),
    schema: analysisOutputSchema,
    maxTokens: 6_000,
  });

  // 7. Assemble and apply the evidence rule.
  reporter.progress("validate", "Checking every fact against its source");
  const ai = describeAiProvider();
  const draft: Report = {
    meta: {
      reportId: `NP-${today.replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`,
      schemaVersion: "2.0",
      isSample: false,
      createdAt: today,
      status: "final",
      provider: ai?.provider,
      model: ai?.model,
      searchProvider: searchProviderName(),
      searchesRun: search.searchesRun,
      pagesRead: competitors.reduce((sum, c) => sum + c.pagesRead, 0),
      durationMs: Date.now() - started,
    },
    intake,
    bottomLine: analysis.bottomLine,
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

function readCompetitorBudget(): number {
  const configured = Number(process.env.SCAN_MAX_COMPETITORS ?? 5);
  return Number.isFinite(configured) ? Math.max(1, Math.min(8, Math.floor(configured))) : 5;
}
