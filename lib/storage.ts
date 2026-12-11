"use client";

import { reportSchema, type Report } from "@/lib/schemas/report";

const INDEX_KEY = "nichepeek.reports";
const reportKey = (id: string) => `nichepeek.report.${id}`;

export interface SavedReportSummary {
  id: string;
  name: string;
  createdAt: string;
  competitorCount: number;
}

// Browser storage can be full, disabled or unavailable, so every access is guarded.

export function saveReport(report: Report): boolean {
  try {
    localStorage.setItem(reportKey(report.meta.reportId), JSON.stringify(report));
    const index = listReports().filter((r) => r.id !== report.meta.reportId);
    index.unshift({
      id: report.meta.reportId,
      name: report.intake.name,
      createdAt: report.meta.createdAt,
      competitorCount: report.competitors.length,
    });
    localStorage.setItem(INDEX_KEY, JSON.stringify(index.slice(0, 50)));
    return true;
  } catch {
    return false;
  }
}

export function loadReport(id: string): Report | null {
  try {
    const raw = localStorage.getItem(reportKey(id));
    if (!raw) return null;
    const parsed = reportSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function listReports(): SavedReportSummary[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    return raw ? (JSON.parse(raw) as SavedReportSummary[]) : [];
  } catch {
    return [];
  }
}

export function deleteReport(id: string): void {
  try {
    localStorage.removeItem(reportKey(id));
    localStorage.setItem(INDEX_KEY, JSON.stringify(listReports().filter((r) => r.id !== id)));
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}
