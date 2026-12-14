import { afterEach, describe, expect, it, vi } from "vitest";
import sample from "@/data/samples/sample-report.json";
import { requestAnalysis } from "@/lib/analyzeClient";
import { intakeFormSchema } from "@/lib/schemas/intake";
import { reportSchema } from "@/lib/schemas/report";

const form = intakeFormSchema.parse({
  name: "Test business",
  industry: "Software",
  whatItDoes: "Helps a team",
  problem: "A problem",
  targetCustomer: "Small teams",
  stage: "idea",
  region: "India",
  pricing: "Free",
  mainFeatures: "Reports",
  websiteUrl: "",
  knownCompetitors: "",
  biggestQuestion: "What next?",
  email: "test@example.com",
});

afterEach(() => vi.unstubAllGlobals());

describe("requestAnalysis stream", () => {
  it("reads a final report even when the stream omits its trailing newline", async () => {
    const report = reportSchema.parse(sample);
    const event = JSON.stringify({ type: "result", id: "database-report-id", report });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(event)));

    await expect(requestAnalysis(form, { onProgress: () => {} }))
      .resolves.toEqual({ id: "database-report-id", report });
  });

  it("warns users to check saved reports when the stream ends without a result", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new ReadableStream({
      start(controller) { controller.close(); },
    }))));

    await expect(requestAnalysis(form, { onProgress: () => {} }))
      .rejects.toThrow("Check My reports before starting another");
  });

  it("warns users to check saved reports when the request loses its network connection", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("NetworkError");
    }));

    await expect(requestAnalysis(form, { onProgress: () => {} }))
      .rejects.toThrow("Check My reports before starting another");
  });
});
