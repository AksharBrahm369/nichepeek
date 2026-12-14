"use client";

import { reportSchema, type Report } from "@/lib/schemas/report";

const INDEX_KEY = "nichepeek.reports";
const REPORT_PREFIX = "nichepeek.report.";

type ReportStorage = Pick<Storage, "length" | "key" | "getItem" | "removeItem">;

export function getLocalReportsForImport(storage: ReportStorage = window.localStorage): Report[] {
  try {
    const keys = new Set<string>();
    const index = storage.getItem(INDEX_KEY);
    if (index) {
      try {
        const entries: unknown = JSON.parse(index);
        if (Array.isArray(entries)) {
          for (const entry of entries) {
            if (entry && typeof entry === "object" && "id" in entry && typeof entry.id === "string") {
              keys.add(`${REPORT_PREFIX}${entry.id}`);
            }
          }
        }
      } catch {
        // The stored index can be malformed while individual reports remain readable.
      }
    }
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(REPORT_PREFIX)) keys.add(key);
    }

    const reports: Report[] = [];
    for (const key of keys) {
      try {
        const raw = storage.getItem(key);
        if (!raw) continue;
        const parsed = reportSchema.safeParse(JSON.parse(raw));
        if (parsed.success) reports.push(parsed.data);
      } catch {
        continue;
      }
    }
    return reports;
  } catch {
    return [];
  }
}

export function clearLocalReportsAfterImport(storage: ReportStorage = window.localStorage): void {
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key === INDEX_KEY || key?.startsWith(REPORT_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Storage may be disabled or unavailable in the browser.
  }
}
