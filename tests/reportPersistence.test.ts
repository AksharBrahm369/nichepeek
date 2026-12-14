import { describe, expect, it, vi } from "vitest";
import sample from "@/data/samples/sample-report.json";
import { toIntake, intakeFormSchema } from "@/lib/schemas/intake";
import { reportSchema } from "@/lib/schemas/report";
import { clearLocalReportsAfterImport, getLocalReportsForImport } from "@/lib/storage";
import {
  failReport,
  importReports,
  loadReport,
  reserveReport,
  saveReport,
  type ReportLoader,
  type ReportPersistence,
} from "@/lib/reportPersistence";

const report = reportSchema.parse(sample);
const intake = toIntake(intakeFormSchema.parse({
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
}));

describe("report persistence operations", () => {
  it("saves a completed report with its finish time", async () => {
    const finishReport = vi.fn(async () => {});
    const persistence: ReportPersistence = {
      useCredit: async () => true,
      createRunningReport: async () => "db-report-id",
      finishReport,
      failReport: async () => {},
      refundCredit: async () => true,
      importReports: async () => {},
    };

    await saveReport(persistence, "db-report-id", report, "2026-12-13T00:00:00.000Z");

    expect(finishReport).toHaveBeenCalledWith("db-report-id", report, "2026-12-13T00:00:00.000Z");
  });

  it("marks a failed report before refunding its credit", async () => {
    const calls: string[] = [];
    const persistence: ReportPersistence = {
      useCredit: async () => true,
      createRunningReport: async () => "db-report-id",
      finishReport: async () => {},
      failReport: async () => { calls.push("failed"); },
      refundCredit: async () => { calls.push("refunded"); return true; },
      importReports: async () => {},
    };

    await expect(failReport(persistence, "db-report-id", "Analysis failed", "2026-12-13T00:00:00.000Z"))
      .resolves.toBeUndefined();
    expect(calls).toEqual(["failed", "refunded"]);
  });

  it("loads a report through its loader", async () => {
    const loader: ReportLoader = { loadReport: async (id) => id === "db-report-id" ? report : null };

    await expect(loadReport(loader, "db-report-id")).resolves.toEqual(report);
    await expect(loadReport(loader, "other-id")).resolves.toBeNull();
  });

  it("imports saved reports without reserving credits", async () => {
    const importSavedReports = vi.fn(async () => {});
    const persistence: ReportPersistence = {
      useCredit: async () => { throw new Error("Import must not consume credits"); },
      createRunningReport: async () => { throw new Error("Import must not create a running report"); },
      finishReport: async () => {},
      failReport: async () => {},
      refundCredit: async () => true,
      importReports: importSavedReports,
    };

    await importReports(persistence, "user-id", [report]);

    expect(importSavedReports).toHaveBeenCalledWith("user-id", [report]);
  });

  it("does not create a report when no credit is available", async () => {
    const createRunningReport = vi.fn(async () => "unused");
    const persistence: ReportPersistence = {
      useCredit: async () => false,
      createRunningReport,
      finishReport: async () => {},
      failReport: async () => {},
      refundCredit: async () => true,
      importReports: async () => {},
    };

    await expect(reserveReport(persistence, "user-id", intake)).resolves.toBeNull();
    expect(createRunningReport).not.toHaveBeenCalled();
  });

  it("finds valid browser reports for import and clears only report storage afterward", () => {
    const values = new Map<string, string>([
      ["nichepeek.reports", JSON.stringify([{ id: report.meta.reportId }])],
      [`nichepeek.report.${report.meta.reportId}`, JSON.stringify(report)],
      ["nichepeek.other-setting", "keep"],
    ]);
    const storage = {
      get length() { return values.size; },
      key(index: number) { return [...values.keys()][index] ?? null; },
      getItem(key: string) { return values.get(key) ?? null; },
      removeItem(key: string) { values.delete(key); },
    };

    expect(getLocalReportsForImport(storage)).toEqual([report]);
    clearLocalReportsAfterImport(storage);
    expect([...values.keys()]).toEqual(["nichepeek.other-setting"]);
  });
});
