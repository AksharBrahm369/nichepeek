import { generateJson } from "@/lib/ai";
import { TEARDOWN_SYSTEM, teardownOutputSchema, teardownPrompt, type TeardownOutput } from "@/lib/ai/prompts/teardown";
import type { Intake } from "@/lib/schemas/intake";
import { BILLING_PERIODS, type Competitor, type Point } from "@/lib/schemas/report";
import { quoteAppears, quoteContainsNumber } from "./quotes";
import type { ResearchedCompetitor } from "./research";
import { pickEnum, scoreSimilarity, toMonthly } from "./scoring";

export class NotAProductError extends Error {}

/**
 * Asks the AI to record the competitor's facts with quotes, then keeps only the
 * facts whose quote is really on the cited page. Everything else becomes "not stated".
 */
export async function teardownCompetitor(intake: Intake, researched: ResearchedCompetitor, id: string): Promise<Competitor> {
  const output = await generateJson({
    task: "teardown",
    system: TEARDOWN_SYSTEM,
    prompt: teardownPrompt(intake, researched, researched.pages),
    schema: teardownOutputSchema,
    maxTokens: 3_000,
  });

  if (!output.isRealProduct) throw new NotAProductError(`${researched.name} is not a product website`);
  return verifyTeardown(output, researched, id);
}

/** Keeps a verified site in the report when enrichment AI is temporarily unavailable. */
export function minimalCompetitor(researched: ResearchedCompetitor, id: string): Competitor {
  const own = researched.pages.find((page) => page.kind === "own_site");
  const candidate = own?.text.split(/\n+/).map((line) => line.trim()).find((line) => line.length >= 3)?.slice(0, 240) ?? null;
  const verifiedHeadline = candidate && own && quoteAppears(candidate, own.text)
    ? { value: candidate, sourceIds: [own.sourceId], quote: candidate }
    : { value: null, sourceIds: [], quote: null };
  return {
    id,
    name: researched.name,
    websiteUrl: researched.websiteUrl,
    type: researched.type,
    description: "Details could not be read right now.",
    closenessReason: "Details could not be read right now",
    headline: verifiedHeadline,
    targetAudience: { value: null, sourceIds: [], quote: null },
    features: [],
    pricing: { summary: null, entryPrice: null, currency: null, billingPeriod: "unknown", monthlyPrice: null, hasFreePlan: null, hasFreeTrial: null, sourceIds: [], quote: null },
    similarity: scoreSimilarity({ problem: 0, customer: 0, features: 0, price: 0, distribution: 0 }),
    strengths: [], weaknesses: [], customerVoice: [], pagesRead: researched.ownPageCount, status: "verified",
  };
}

export function verifyTeardown(output: TeardownOutput, researched: ResearchedCompetitor, id: string): Competitor {
  const pageText = new Map(researched.pages.map((p) => [p.sourceId, p.text]));
  const ownIds = new Set(researched.pages.filter((p) => p.kind === "own_site").map((p) => p.sourceId));
  const reviewIds = new Set(researched.pages.filter((p) => p.kind === "review").map((p) => p.sourceId));

  /** A fact counts only if it cites one of the product's own pages and its quote is on that page. */
  const proven = (sourceId: string | null, quote: string | null) =>
    Boolean(sourceId && ownIds.has(sourceId) && quoteAppears(quote, pageText.get(sourceId) ?? ""));

  const headline = output.headline;
  const headlineOk = proven(headline.sourceId, headline.quote);
  const audience = output.targetAudience;
  const audienceOk = Boolean(audience.value) && proven(audience.sourceId, audience.quote);

  const p = output.pricing;
  const billingPeriod = pickEnum(p.billingPeriod, BILLING_PERIODS, "unknown");
  const pricingQuoteOk = proven(p.sourceId, p.quote);
  // A price number is kept only if that exact number is inside the verified quote.
  const priceOk = pricingQuoteOk && p.entryPrice !== null && quoteContainsNumber(p.quote, p.entryPrice);
  const pricingOk = pricingQuoteOk && (p.entryPrice === null || priceOk);

  const points = (items: { value: string; kind?: string; sourceId: string | null; quote: string | null }[]): Point[] =>
    items.slice(0, 3).flatMap((item): Point[] => {
      const kind = item.kind === "not_found" ? "not_found" : "stated";
      if (kind === "not_found") {
        return item.sourceId && ownIds.has(item.sourceId)
          ? [{ value: item.value, sourceIds: [item.sourceId], quote: null, kind }]
          : [];
      }
      return proven(item.sourceId, item.quote)
        ? [{ value: item.value, sourceIds: [item.sourceId!], quote: item.quote, kind }]
        : [];
    });

  return {
    id,
    name: researched.name,
    websiteUrl: researched.websiteUrl,
    type: researched.type,
    description: output.description,
    closenessReason: output.closenessReason,
    headline: headlineOk
      ? { value: headline.value || headline.quote, sourceIds: [headline.sourceId!], quote: headline.quote }
      : { value: null, sourceIds: [], quote: null },
    targetAudience: audienceOk
      ? { value: audience.value, sourceIds: [audience.sourceId!], quote: audience.quote }
      : { value: null, sourceIds: [], quote: null },
    features: output.features
      .filter((f) => proven(f.sourceId, f.quote))
      .slice(0, 6)
      .map((f) => ({ name: f.name, sourceIds: [f.sourceId!], quote: f.quote })),
    pricing: pricingOk
      ? {
          summary: p.summary,
          entryPrice: priceOk ? p.entryPrice : null,
          currency: priceOk && p.currency ? p.currency.toUpperCase().slice(0, 3) : null,
          billingPeriod: priceOk ? billingPeriod : "unknown",
          monthlyPrice: priceOk ? toMonthly(p.entryPrice, billingPeriod) : null,
          hasFreePlan: p.hasFreePlan,
          hasFreeTrial: p.hasFreeTrial,
          sourceIds: [p.sourceId!],
          quote: p.quote,
        }
      : { summary: null, entryPrice: null, currency: null, billingPeriod: "unknown", monthlyPrice: null, hasFreePlan: null, hasFreeTrial: null, sourceIds: [], quote: null },
    similarity: scoreSimilarity(output.similarity),
    strengths: points(output.strengths),
    weaknesses: points(output.weaknesses),
    customerVoice: output.customerVoice
      .filter((v) => reviewIds.has(v.sourceId) && quoteAppears(v.quote, pageText.get(v.sourceId) ?? ""))
      .slice(0, 4)
      .map((v) => ({
        quote: v.quote,
        sentiment: v.sentiment.toLowerCase().startsWith("p") ? ("praise" as const) : ("complaint" as const),
        sourceId: v.sourceId,
      })),
    pagesRead: researched.ownPageCount,
    status: "verified",
  };
}
