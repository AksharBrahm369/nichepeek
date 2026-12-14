"use client";

import { useEffect, useState } from "react";
import { clearLocalReportsAfterImport, getLocalReportsForImport } from "@/lib/storage";
import type { Report } from "@/lib/schemas/report";

export function ImportReportsBanner() {
  const [reports, setReports] = useState<Report[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setReports(getLocalReportsForImport());
  }, []);

  async function importSavedReports() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/reports/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reports }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "The reports could not be imported.");
      clearLocalReportsAfterImport();
      setReports([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The reports could not be imported.");
    } finally {
      setBusy(false);
    }
  }

  if (reports.length === 0) return null;

  return (
    <aside className="mb-6 rounded-[14px] border border-cobalt/30 bg-cobalt-soft p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="font-semibold">Move {reports.length} reports from this browser to your account?</p>
        <button type="button" onClick={importSavedReports} disabled={busy} className="btn btn-primary">
          {busy ? "Moving reports" : "Move reports"}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-risk">{error}</p>}
    </aside>
  );
}
