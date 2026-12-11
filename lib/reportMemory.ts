"use client";

import type { Report } from "@/lib/schemas/report";

/** Holds the latest report in memory, in case browser storage is unavailable. */
const reports = new Map<string, Report>();

export const rememberReport = (report: Report) => reports.set(report.meta.reportId, report);
export const recallReport = (id: string) => reports.get(id) ?? null;
