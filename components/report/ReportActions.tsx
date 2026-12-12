"use client";

import type { Report } from "@/lib/schemas/report";

export function ReportActions({ report }: { report: Report }) {
  function downloadData() {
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
      <button type="button" onClick={() => window.print()} className="btn btn-primary">
        Save as PDF
      </button>
      <button type="button" onClick={downloadData} className="btn btn-quiet">
        Download the data
      </button>
    </div>
  );
}
