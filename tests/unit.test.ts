import { describe, expect, it } from "vitest";
import { scorePriority, scoreSimilarity, pickEnum, similarityBand } from "@/lib/analysis/scoring";
import { enforceEvidence } from "@/lib/analysis/evidence";
import { findPricingLink, htmlToText } from "@/lib/sources/html";
import { parseRobots } from "@/lib/sources/robots";
import { parseJsonText } from "@/lib/utils/json";
import { intakeFormSchema, splitList, toIntake } from "@/lib/schemas/intake";
import { reportSchema, type Report } from "@/lib/schemas/report";
import sample from "@/data/samples/sample-report.json";

describe("similarity", () => {
  it("clamps parts and computes the total itself", () => {
    const s = scoreSimilarity({ problem: 5, customer: 2.6, features: -1, price: 1, distribution: 1 });
    expect(s).toMatchObject({ problem: 3, customer: 3, features: 0, price: 1, distribution: 1, total: 8, band: "direct_threat" });
  });

  it("assigns bands at the boundaries", () => {
    expect(similarityBand(10)).toBe("direct_threat");
    expect(similarityBand(7)).toBe("partial_overlap");
    expect(similarityBand(5)).toBe("partial_overlap");
    expect(similarityBand(4)).toBe("low_overlap");
  });
});

describe("priority", () => {
  it("multiplies the four ratings after clamping to 1-5", () => {
    expect(scorePriority({ pain: 5, rivalsWeakness: 5, hardToCopy: 3, fit: 9 }).score).toBe(375);
    expect(scorePriority({ pain: 0, rivalsWeakness: 1, hardToCopy: 1, fit: 1 }).score).toBe(1);
  });
});

describe("pickEnum", () => {
  it("normalises spacing, case and hyphens", () => {
    expect(pickEnum("Fix now", ["fix_now", "ignore"] as const, "ignore")).toBe("fix_now");
    expect(pickEnum("open-source", ["open_source", "direct"] as const, "direct")).toBe("open_source");
    expect(pickEnum("banana", ["a", "b"] as const, "b")).toBe("b");
  });
});

describe("html", () => {
  it("extracts readable text and drops scripts", () => {
    const text = htmlToText(
      `<html><head><meta name="description" content="Desc &amp; more"><script>var x=1</script></head><body><h1>Hello</h1><p>World &rupee;99</p></body></html>`,
    );
    expect(text).toContain("Desc & more");
    expect(text).toContain("Hello");
    expect(text).toContain("World ₹99");
    expect(text).not.toContain("var x");
  });

  it("finds a same-site pricing link and ignores other sites", () => {
    const html = `<a href="https://other.com/pricing">x</a><a href="/plans">Plans</a>`;
    expect(findPricingLink(html, "https://www.example.com/")).toBe("https://www.example.com/plans");
  });
});

describe("robots", () => {
  it("reads only the rules for all user agents", () => {
    const rules = parseRobots("User-agent: Googlebot\nDisallow: /g\n\nUser-agent: *\nDisallow: /private\nDisallow:\n");
    expect(rules).toEqual(["/private"]);
  });
});

describe("json parsing", () => {
  it("handles code fences and surrounding text", () => {
    expect(parseJsonText('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonText('Here you go: {"a":2} thanks')).toEqual({ a: 2 });
  });
});

describe("intake", () => {
  it("splits lists and normalises the website", () => {
    expect(splitList("a, b\nc;; ")).toEqual(["a", "b", "c"]);
    const parsed = intakeFormSchema.parse({
      name: "Test", industry: "Tools", whatItDoes: "Does things", problem: "A problem", targetCustomer: "Teams",
      stage: "idea", region: "India", pricing: "Free", mainFeatures: "One, Two", websiteUrl: "example.com",
      knownCompetitors: "", biggestQuestion: "What next?", email: "a@b.co",
    });
    const intake = toIntake(parsed);
    expect(intake.websiteUrl).toBe("https://example.com/");
    expect(intake.mainFeatures).toEqual(["One", "Two"]);
    expect(intake.knownCompetitors).toEqual([]);
  });

  it("rejects an invalid website and missing answers", () => {
    const result = intakeFormSchema.safeParse({ name: "", websiteUrl: "not a url", email: "x" });
    expect(result.success).toBe(false);
  });
});

describe("sample report", () => {
  it("matches the report schema and the evidence rule", () => {
    const report = reportSchema.parse(sample);
    expect(enforceEvidence(report)).toEqual(report);
  });
});

describe("evidence rule", () => {
  it("removes facts with unknown sources", () => {
    const report = reportSchema.parse(sample) as Report;
    const tampered: Report = {
      ...report,
      competitors: report.competitors.map((c, i) =>
        i === 0 ? { ...c, pricing: { ...c.pricing, sourceIds: ["S999"] }, weaknesses: [{ value: "Made up", sourceIds: ["S999"] }] } : c,
      ),
      gaps: [...report.gaps, { ...report.gaps[0], id: "G9", evidenceSourceIds: ["S999"] }],
    };
    const cleaned = enforceEvidence(tampered);
    expect(cleaned.competitors[0].pricing.value).toBeNull();
    expect(cleaned.competitors[0].weaknesses).toEqual([]);
    expect(cleaned.gaps.find((g) => g.id === "G9")).toBeUndefined();
  });
});
