import type { TeardownPage } from "@/lib/ai/prompts/teardown";
import type { SearchClient, SearchResult } from "@/lib/search";
import { fetchPage, type FetchedPage } from "@/lib/sources/fetchPage";
import type { Candidate } from "./discover";
import { baseDomain, matchesDomain, NOT_COMPETITOR_DOMAINS, REVIEW_DOMAINS } from "./domains";
import { compactName, pageMentionsName } from "./quotes";
import type { SourceRegistry } from "./registry";

export interface ResearchedCompetitor extends Candidate {
  websiteUrl: string | null;
  pages: TeardownPage[];
  ownPageCount: number;
}

export type ResearchOutcome = { ok: true; competitor: ResearchedCompetitor } | { ok: false; reason: string };

interface Context {
  search: SearchClient;
  sources: SourceRegistry;
  country: string | undefined;
  checkedAt: string;
  discovery: { ref: string; result: SearchResult }[];
  skipReviews?: () => boolean;
  onDecision?: (message: string) => void;
}

/**
 * Confirms a competitor and gathers its evidence:
 * 1. finds its real website (Google's knowledge panel, then matching results),
 * 2. confirms the homepage is really that product,
 * 3. reads its pricing and features pages,
 * 4. collects what users say about it on review sites and forums.
 */
export async function researchCompetitor(candidate: Candidate, ctx: Context): Promise<ResearchOutcome> {
  if (candidate.type === "substitute") return researchSubstitute(candidate, ctx);

  const site = await findOfficialSite(candidate, ctx);
  if (!site.ok) return site;
  const home = site.page;

  const pages: TeardownPage[] = [ownPage(home, ctx)];

  const pricing = await findPricingPage(candidate.name, home, ctx);
  if (pricing) pages.push(ownPage(pricing, ctx));

  if (home.featuresUrl && home.featuresUrl !== pricing?.url) {
    const features = await fetchPage(home.featuresUrl);
    if (features.ok) pages.push(ownPage(features.page, ctx));
  }

  const ownPageCount = pages.length;
  if (ctx.skipReviews?.()) ctx.onDecision?.("Skipping reviews to finish faster");
  else pages.push(...(await collectReviews(candidate.name, ctx)));

  return { ok: true, competitor: { ...candidate, websiteUrl: home.url, pages, ownPageCount } };
}

async function findOfficialSite(candidate: Candidate, ctx: Context): Promise<{ ok: true; page: FetchedPage } | { ok: false; reason: string }> {
  const tried = new Set<string>();

  const tryUrl = async (url: string | null): Promise<FetchedPage | null> => {
    if (!url) return null;
    let root: string;
    try {
      const parsed = new URL(url);
      root = `${parsed.protocol}//${parsed.host}/`;
    } catch {
      return null;
    }
    if (tried.has(root) || matchesDomain(root, NOT_COMPETITOR_DOMAINS)) return null;
    tried.add(root);
    const outcome = await fetchPage(root);
    return outcome.ok && pageMentionsName(candidate.name, `${outcome.page.title}\n${outcome.page.text}`, outcome.page.url)
      ? outcome.page
      : null;
  };

  // A URL the search results already showed is the cheapest check.
  const fromResults = await tryUrl(candidate.suggestedUrl);
  if (fromResults) return { ok: true, page: fromResults };

  // Otherwise ask Google for the official site.
  const { results, extras } = await ctx.search.google(`${candidate.name} official website`, { country: ctx.country, num: 6 });
  const fromPanel = await tryUrl(extras.knowledgeWebsite);
  if (fromPanel) return { ok: true, page: fromPanel };

  const key = compactName(candidate.name.split(/\s+/)[0] ?? candidate.name);
  const likely = results.filter((r) => key.length >= 3 && compactName(baseDomain(r.url)).includes(key));
  for (const result of likely.slice(0, 2)) {
    const page = await tryUrl(result.url);
    if (page) return { ok: true, page };
  }

  return { ok: false, reason: tried.size ? "Its website could not be opened or did not match the name" : "Its official website could not be found" };
}

async function findPricingPage(name: string, home: FetchedPage, ctx: Context): Promise<FetchedPage | null> {
  const origin = new URL(home.url).origin;
  const guesses = [home.pricingUrl, `${origin}/pricing`, `${origin}/plans`].filter((u): u is string => Boolean(u));

  for (const url of [...new Set(guesses)]) {
    const outcome = await fetchPage(url);
    if (outcome.ok && /(\d|free|price|plan|month|year)/i.test(outcome.page.text) && outcome.page.url !== home.url) {
      return outcome.page;
    }
  }

  // Last try: ask Google for the pricing page on the same site.
  const { results } = await ctx.search.google(`${name} pricing site:${baseDomain(home.url)}`, { num: 3 });
  const match = results.find((r) => baseDomain(r.url) === baseDomain(home.url) && r.url !== home.url);
  if (!match) return null;
  const outcome = await fetchPage(match.url);
  return outcome.ok ? outcome.page : null;
}

async function collectReviews(name: string, ctx: Context): Promise<TeardownPage[]> {
  const { results } = await ctx.search.google(`"${name}" reviews`, { country: ctx.country, num: 10 });
  const pages: TeardownPage[] = [];

  for (const result of results) {
    const domain = matchesDomain(result.url, Object.keys(REVIEW_DOMAINS));
    if (!domain || result.content.length < 40) continue;
    if (!compactName(`${result.title} ${result.content}`).includes(compactName(name))) continue;
    const source = ctx.sources.add({
      url: result.url,
      title: result.title,
      sourceType: REVIEW_DOMAINS[domain],
      checkedAt: ctx.checkedAt,
    });
    pages.push({ sourceId: source.id, url: result.url, text: `${result.title}\n${result.content}`, kind: "review" });
    if (pages.length >= 5) break;
  }
  return pages;
}

/** A substitute (spreadsheets, WhatsApp, an agency) has no website; its evidence is what people write. */
function researchSubstitute(candidate: Candidate, ctx: Context): ResearchOutcome {
  const pages = ctx.discovery
    .filter(({ ref }) => candidate.resultRefs.includes(ref))
    .slice(0, 4)
    .map(({ result }) => {
      const domain = matchesDomain(result.url, Object.keys(REVIEW_DOMAINS));
      const source = ctx.sources.add({
        url: result.url,
        title: result.title,
        sourceType: domain ? REVIEW_DOMAINS[domain] : "search_result",
        checkedAt: ctx.checkedAt,
      });
      // Treated as the substitute's "own" material: it is the only description of it that exists.
      return { sourceId: source.id, url: result.url, text: `${result.title}\n${result.content}`, kind: "own_site" as const };
    });

  return pages.length
    ? { ok: true, competitor: { ...candidate, websiteUrl: null, pages, ownPageCount: pages.length } }
    : { ok: false, reason: "No search result describes it" };
}

function ownPage(page: FetchedPage, ctx: Context): TeardownPage {
  const source = ctx.sources.add({
    url: page.url,
    title: page.title,
    sourceType: "own_site",
    checkedAt: ctx.checkedAt,
    contentHash: page.contentHash,
  });
  return { sourceId: source.id, url: page.url, text: page.text, kind: "own_site" };
}
