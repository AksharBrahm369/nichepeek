import { generateJson } from "@/lib/ai";
import { CANDIDATES_SYSTEM, candidatesOutputSchema, candidatesPrompt } from "@/lib/ai/prompts/candidates";
import { PLAN_SYSTEM, planOutputSchema, planPrompt } from "@/lib/ai/prompts/plan";
import type { Intake } from "@/lib/schemas/intake";
import { COMPETITOR_TYPES, type CompetitorType } from "@/lib/schemas/report";
import type { SearchClient, SearchResult } from "@/lib/search";
import { mapWithLimit } from "@/lib/utils/concurrency";
import { matchesDomain, NOT_COMPETITOR_DOMAINS } from "./domains";
import { compactName } from "./quotes";
import { pickEnum } from "./scoring";

const MAX_RESULTS = 45;
const MAX_CANDIDATES = 8;

export interface Candidate {
  name: string;
  suggestedUrl: string | null;
  type: CompetitorType;
  resultRefs: string[];
}

export interface SearchPlan {
  queries: string[];
  country: string | undefined;
}

export async function planSearch(intake: Intake): Promise<SearchPlan> {
  let queries: string[] = [];
  let country: string | undefined;
  try {
    const plan = await generateJson({ task: "plan", system: PLAN_SYSTEM, prompt: planPrompt(intake), schema: planOutputSchema, maxTokens: 1_500 });
    queries = plan.queries;
    const code = plan.countryCode?.toLowerCase().trim();
    country = code && /^[a-z]{2}$/.test(code) ? code : undefined;
  } catch (error) {
    console.error("[plan] using fallback searches", error);
    queries = [
      `${intake.industry} for ${intake.targetCustomer}`,
      `best ${intake.industry} ${intake.region}`,
      `${intake.industry} alternatives`,
    ];
  }

  const fromKnown = intake.knownCompetitors.slice(0, 3).flatMap((name) => [`${name} alternatives`, `${name} vs`]);
  return { queries: [...new Set([...queries, ...fromKnown].map((q) => q.trim()))].slice(0, 9), country };
}

export async function runDiscovery(search: SearchClient, plan: SearchPlan): Promise<SearchResult[]> {
  const batches = await mapWithLimit(plan.queries, 3, (query) =>
    search.search(query, { country: plan.country, num: 10, broad: true }),
  );
  const seen = new Set<string>();
  const merged: SearchResult[] = [];
  for (const result of batches.flat()) {
    if (seen.has(result.url)) continue;
    seen.add(result.url);
    merged.push(result);
  }
  return merged.slice(0, MAX_RESULTS);
}

export async function pickCandidates(intake: Intake, refs: { ref: string; result: SearchResult }[]): Promise<Candidate[]> {
  const output = await generateJson({
    task: "candidates",
    system: CANDIDATES_SYSTEM,
    prompt: candidatesPrompt(intake, refs),
    schema: candidatesOutputSchema,
    maxTokens: 4_000,
    retryMaxTokens: 8_000,
  });

  const own = compactName(intake.name);
  const seen = new Set<string>();
  let hasSubstitute = false;
  const picked: Candidate[] = [];

  // Products mentioned in more results tend to be the ones customers actually compare.
  const ranked = [...output.competitors].sort((a, b) => b.mentions - a.mentions);

  for (const raw of ranked) {
    const name = raw.name.trim();
    const key = compactName(name);
    if (!key || key === own || seen.has(key)) continue;

    const type = pickEnum(raw.type, COMPETITOR_TYPES, "direct");
    if (type === "substitute") {
      if (hasSubstitute) continue;
      hasSubstitute = true;
    }

    let suggestedUrl: string | null = null;
    if (raw.websiteUrl && type !== "substitute") {
      try {
        const url = new URL(/^https?:\/\//i.test(raw.websiteUrl) ? raw.websiteUrl : `https://${raw.websiteUrl}`);
        suggestedUrl = matchesDomain(url.toString(), NOT_COMPETITOR_DOMAINS) ? null : `${url.protocol}//${url.host}/`;
      } catch {
        suggestedUrl = null;
      }
    }

    seen.add(key);
    picked.push({ name, suggestedUrl, type, resultRefs: raw.resultRefs });
    if (picked.length >= MAX_CANDIDATES) break;
  }
  return picked;
}
