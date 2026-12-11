"use client";

import Link from "next/link";
import type { Report } from "@/lib/schemas/report";

export function ReportActions({ report }: { report: Report }) {
  function downloadJson() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${report.meta.reportId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="no-print flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => window.print()}
        className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90"
      >
        Save as PDF
      </button>
      <button
        type="button"
        onClick={downloadJson}
        className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:border-accent"
      >
        Download data
      </button>
      <Link href="/#analyze" className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:border-accent">
        New analysis
      </Link>
    </div>
  );
}
