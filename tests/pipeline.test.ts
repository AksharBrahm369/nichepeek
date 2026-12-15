import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runAnalysis } from "@/lib/analysis/pipeline";
import { intakeFormSchema, toIntake } from "@/lib/schemas/intake";
// @ts-expect-error -- plain JS test helper without types
import { respond } from "./mock/responder.mjs";

const sites = {
  payping: "https://payping.test",
  duedesk: "https://duedesk.test",
  billbooks: "https://billbooks.test",
  fakeco: "https://holidayhomes.test",
  dead: "https://deadtool.test",
};

beforeEach(() => {
  process.env.SERPER_API_KEY = "test";
  process.env.GEMINI_API_KEY = "test";
  process.env.AI_PROVIDER = "gemini";
  process.env.SCAN_MAX_COMPETITORS = "8";
  delete process.env.TAVILY_API_KEY;
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const result = respond(url, { body: init?.body as string | undefined }, sites);
    if (!result) throw new TypeError("fetch failed");
    return new Response(result.body, { status: result.status, headers: result.headers });
  });
});

afterEach(() => vi.unstubAllGlobals());

const intake = toIntake(
  intakeFormSchema.parse({
    name: "InvoiceNudge", industry: "Invoicing for freelancers", whatItDoes: "Sends payment reminders",
    problem: "Late payments", targetCustomer: "Freelancers in India", stage: "building", region: "India",
    pricing: "From ₹299 a month", mainFeatures: "Reminders, WhatsApp", websiteUrl: "", knownCompetitors: "Zoho Invoice",
    biggestQuestion: "Is my price too high?", email: "a@b.co",
  }),
);

describe("runAnalysis", () => {
  it("produces a verified report end to end", async () => {
    const stages: string[] = [];
    const found: string[] = [];
    const report = await runAnalysis(intake, {
      progress: (stage) => stages.push(stage),
      found: (name) => found.push(name),
    });

    expect([...new Set(stages)]).toEqual(["plan", "search", "candidates", "verify", "teardown", "analysis", "validate"]);

    // Official sites are found through Google (knowledge panel and results), not guessed.
    const names = report.competitors.map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(["PayPing", "DueDesk", "BillBooks", "Manual follow-up"]));
    expect(report.competitors.find((c) => c.name === "PayPing")!.websiteUrl).toBe("https://payping.test/");
    expect(report.competitors.find((c) => c.name === "BillBooks")!.websiteUrl).toBe("https://billbooks.test/");

    // Review sites, unreachable sites and sites that are not the named product are left out, with reasons.
    expect(names).not.toContain("G2 list");
    const left = Object.fromEntries(report.excluded.map((e) => [e.name, e.reason]));
    expect(Object.keys(left)).toEqual(expect.arrayContaining(["FakeCo", "G2 list"]));

    const payping = report.competitors.find((c) => c.name === "PayPing")!;
    const duedesk = report.competitors.find((c) => c.name === "DueDesk")!;
    const billbooks = report.competitors.find((c) => c.name === "BillBooks")!;

    // Prices come from the pricing page, with the number inside a quote that is really on the page.
    expect(payping.pricing).toMatchObject({ entryPrice: 499, currency: "INR", billingPeriod: "month", monthlyPrice: 499 });
    expect(duedesk.pricing).toMatchObject({ entryPrice: 199, hasFreePlan: true });
    // A made-up price is dropped entirely.
    expect(billbooks.pricing.summary).toBeNull();
    expect(billbooks.pricing.entryPrice).toBeNull();

    // Made-up quotes are removed; real ones stay.
    for (const c of report.competitors) {
      expect(c.features.some((f) => f.name === "AI chatbot")).toBe(false);
      expect(c.strengths.some((s) => s.value === "Huge user base")).toBe(false);
      expect(c.weaknesses.some((w) => w.value === "Invented weakness")).toBe(false);
      expect(c.customerVoice.some((v) => v.quote.includes("changed my life"))).toBe(false);
    }
    expect(payping.features.length).toBeGreaterThan(0);
    expect(payping.strengths.map((s) => s.value)).toContain("Quick to set up");
    expect(payping.weaknesses).toContainEqual(expect.objectContaining({ value: "No WhatsApp reminders", kind: "not_found" }));

    // Customer voice comes from review and forum results, quoted exactly.
    expect(payping.customerVoice).toContainEqual(expect.objectContaining({ sentiment: "complaint" }));
    const voiceSource = report.sources.find((s) => s.id === payping.customerVoice[0].sourceId)!;
    expect(["community", "review_site"]).toContain(voiceSource.sourceType);

    // Every listed source is used, and every reference points to a listed source.
    const ids = new Set(report.sources.map((s) => s.id));
    for (const c of report.competitors) {
      for (const sid of [...c.features.flatMap((f) => f.sourceIds), ...c.pricing.sourceIds, ...c.customerVoice.map((v) => v.sourceId)]) {
        expect(ids.has(sid)).toBe(true);
      }
    }
    expect(report.sources.some((s) => s.url.includes("example.org/top10"))).toBe(false);

    // Gaps: unsupported ones dropped, calls and levels in plain terms, first step cleared for "ignore".
    expect(report.gaps.map((g) => g.title)).toEqual(["No WhatsApp reminders", "Invoice creation"]);
    expect(report.gaps[0]).toMatchObject({ call: "fix_now", priority: { score: 375, level: "high" } });
    expect(report.gaps[1]).toMatchObject({ call: "ignore", firstStep: null });

    // Feature grid matches names loosely and marks missing answers as unknown.
    expect(report.featureGrid.rows[0].values["Free plan"]).toBe("strong");
    expect(report.featureGrid.rows[1].values["Free plan"]).toBe("unknown");

    expect(report.bottomLine).toHaveLength(3);
    expect(report.answerToBiggestQuestion.sourceIds).not.toContain("S404");
    expect(report.meta.searchProvider).toBe("Google");
    expect(report.meta.searchesRun).toBeGreaterThan(3);
    expect(found).toEqual(expect.arrayContaining(["PayPing", "DueDesk"]));
  });
});
