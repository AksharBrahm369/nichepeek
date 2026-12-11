import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runAnalysis } from "@/lib/analysis/pipeline";
import { toIntake, intakeFormSchema } from "@/lib/schemas/intake";
// @ts-expect-error -- plain JS test helper without types
import { respond } from "./mock/responder.mjs";

const sites = {
  payping: "https://payping.test",
  duedesk: "https://duedesk.test",
  billbooks: "https://billbooks.test",
  dead: "https://deadtool.test",
};

beforeEach(() => {
  process.env.TAVILY_API_KEY = "test";
  process.env.GEMINI_API_KEY = "test";
  process.env.AI_PROVIDER = "gemini";
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const result = respond(url, { body: init?.body as string | undefined }, sites);
    if (!result) throw new TypeError("fetch failed");
    return new Response(result.body, { status: result.status, headers: result.headers });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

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
    const report = await runAnalysis(intake, (stage) => stages.push(stage));

    // Every stage reported progress, in order.
    expect([...new Set(stages)]).toEqual(["plan", "search", "candidates", "verify", "teardown", "analysis", "validate"]);

    // Review sites are never competitors; unreachable sites are excluded with a reason.
    const names = report.competitors.map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(["PayPing", "DueDesk", "BillBooks", "Manual follow-up"]));
    expect(names).not.toContain("G2 list");
    expect(report.excluded.map((e) => e.name)).toContain("DeadTool");

    // Pricing pages were found and used as evidence.
    expect(report.sources.some((s) => s.url.endsWith("/pricing"))).toBe(true);
    expect(report.sources.some((s) => s.url.endsWith("/plans"))).toBe(true);

    // Invented source IDs were stripped; unsourced pricing became unknown.
    const ids = new Set(report.sources.map((s) => s.id));
    const billbooks = report.competitors.find((c) => c.name === "BillBooks")!;
    expect(billbooks.pricing.value).toBeNull();
    for (const c of report.competitors) {
      for (const sid of [...c.mainFeatures.sourceIds, ...c.weaknesses.flatMap((w) => w.sourceIds)]) {
        expect(ids.has(sid)).toBe(true);
      }
      expect(c.weaknesses.some((w) => w.value === "Invented claim")).toBe(false);
      expect(c.similarity.total).toBe(
        c.similarity.problem + c.similarity.customer + c.similarity.features + c.similarity.price + c.similarity.distribution,
      );
    }

    // Competitors are sorted by similarity.
    const totals = report.competitors.map((c) => c.similarity.total);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));

    // Gaps without evidence are dropped; calls and scores are normalised.
    expect(report.gaps.map((g) => g.title)).toEqual(["No WhatsApp reminders", "Invoice creation"]);
    expect(report.gaps[0]).toMatchObject({ call: "fix_now", priority: { score: 375 }, checks: { copyRisk: "medium" } });

    // Feature grid: one row for you, one per competitor, unknown where the model said nothing.
    expect(report.featureGrid.rows[0].subject).toBe("self");
    expect(report.featureGrid.rows).toHaveLength(report.competitors.length + 1);
    expect(report.featureGrid.rows[1].values["Free plan"]).toBe("unknown");

    expect(report.answerToBiggestQuestion.sourceIds).not.toContain("S404");
  });
});
