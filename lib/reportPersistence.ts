import type { Intake } from "@/lib/schemas/intake";
import type { Report } from "@/lib/schemas/report";

export interface ReportPersistence {
  useCredit(userId: string): Promise<boolean>;
  createRunningReport(userId: string, intake: Intake, startedAt: string): Promise<string>;
  finishReport(reportId: string, report: Report, finishedAt: string): Promise<void>;
  failReport(reportId: string, error: string, finishedAt: string): Promise<void>;
  refundCredit(reportId: string): Promise<boolean>;
  importReports(userId: string, reports: Report[]): Promise<void>;
}

export interface ReportLoader {
  loadReport(reportId: string): Promise<Report | null>;
}

export async function reserveReport(
  persistence: ReportPersistence,
  userId: string,
  intake: Intake,
  startedAt = new Date().toISOString(),
): Promise<string | null> {
  if (!(await persistence.useCredit(userId))) return null;
  return persistence.createRunningReport(userId, intake, startedAt);
}

export async function saveReport(
  persistence: ReportPersistence,
  reportId: string,
  report: Report,
  finishedAt = new Date().toISOString(),
): Promise<void> {
  await persistence.finishReport(reportId, report, finishedAt);
}

export async function failReport(
  persistence: ReportPersistence,
  reportId: string,
  error: string,
  finishedAt = new Date().toISOString(),
): Promise<void> {
  await persistence.failReport(reportId, error, finishedAt);
  if (!(await persistence.refundCredit(reportId))) {
    throw new Error("The report failed, but its credit could not be refunded.");
  }
}

export async function loadReport(loader: ReportLoader, reportId: string): Promise<Report | null> {
  return loader.loadReport(reportId);
}

export async function importReports(
  persistence: ReportPersistence,
  userId: string,
  reports: Report[],
): Promise<void> {
  await persistence.importReports(userId, reports);
}
