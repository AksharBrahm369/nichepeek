import { generateJson } from "@/lib/ai";
import { CANDIDATES_SYSTEM, candidatesOutputSchema, candidatesPrompt } from "@/lib/ai/prompts/candidates";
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
  // Query planning does not need an AI round trip. Keeping this deterministic
  // saves one quota-consuming request and lets the search stage start instantly.
  const queries = [
    `${intake.industry} for ${intake.targetCustomer}`,
    `best ${intake.industry} ${intake.region}`,
    `${intake.industry} alternatives`,
  ];
  const country = undefined;

  const fromKnown = intake.knownCompetitors.slice(0, 3).flatMap((name) => [`${name} alternatives`, `${name} vs`]);
  return { queries: [...new Set([...queries, ...fromKnown].map((q) => q.trim()))].slice(0, 5), country };
}

export async function runDiscovery(search: SearchClient, plan: SearchPlan): Promise<SearchResult[]> {
  const batches = await mapWithLimit(plan.queries, 3, (query) =>
    search.search(query, { country: plan.country, num: 8, broad: false }),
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
  let output: { competitors: { name: string; websiteUrl?: string | null; type?: string; resultRefs: string[]; mentions: number }[] };
  try {
    output = await generateJson({
      task: "candidates",
      system: CANDIDATES_SYSTEM,
      prompt: candidatesPrompt(intake, refs),
      schema: candidatesOutputSchema,
      maxTokens: 2_000,
      retryMaxTokens: 2_000,
      model: process.env.GEMINI_FAST_MODEL || undefined,
    });
  } catch (error) {
    // Search results are already sufficient to continue a report. Do not make
    // the entire scan fail just because the candidate-ranking AI call timed out.
    console.error("[candidates] using search-result fallback", error);
    output = { competitors: fallbackCandidates(refs) };
  }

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

function fallbackCandidates(refs: { ref: string; result: SearchResult }[]) {
  const seen = new Set<string>();
  return refs.flatMap(({ ref, result }) => {
    try {
      const url = new URL(result.url);
      const host = url.hostname.replace(/^www\./, "");
      if (NOT_COMPETITOR_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))) return [];
      const name = result.title.split(/[|–—:-]/)[0]?.trim() || host.split(".")[0];
      const key = compactName(name);
      if (!key || seen.has(key)) return [];
      seen.add(key);
      return [{ name, websiteUrl: `${url.protocol}//${url.host}/`, type: "direct", resultRefs: [ref], mentions: 1 }];
    } catch {
      return [];
    }
  }).slice(0, MAX_CANDIDATES);
}
