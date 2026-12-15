"use client";

import { useEffect, useState } from "react";
import { ReportView } from "./ReportView";
import type { Report } from "@/lib/schemas/report";

const KEY = "nichepeek.local-report";

export function saveLocalReport(report: Report): void {
  window.sessionStorage.setItem(KEY, JSON.stringify(report));
}

export function LocalReportView() {
  const [report, setReport] = useState<Report | null>(null);
  useEffect(() => {
    try {
      const parsed = JSON.parse(window.sessionStorage.getItem(KEY) || "null") as Report | null;
      setReport(parsed);
    } catch {
      setReport(null);
    }
  }, []);

  return report ? <ReportView report={report} /> : <p className="mx-auto max-w-2xl px-5 pt-20 text-ink-2">The local report is no longer available. Please run the scan again.</p>;
}
