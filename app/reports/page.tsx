"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { deleteReport, listReports, type SavedReportSummary } from "@/lib/storage";
import { formatDate } from "@/lib/utils/dates";

export default function ReportsPage() {
  const [reports, setReports] = useState<SavedReportSummary[] | null>(null);

  useEffect(() => {
    setReports(listReports());
  }, []);

  function remove(id: string) {
    deleteReport(id);
    setReports(listReports());
  }

  return (
    <div className="mx-auto max-w-4xl px-5 pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My reports</h1>
          <p className="mt-1 text-sm text-muted">Reports are saved in this browser.</p>
        </div>
        <Link href="/#analyze" className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink">
          New analysis
        </Link>
      </div>

      <div className="mt-8">
        {reports === null ? (
          <p className="text-muted">Loading…</p>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line p-10 text-center">
            <p className="font-medium">No reports yet</p>
            <p className="mt-1 text-sm text-muted">Run your first analysis, or look at the sample report.</p>
            <Link href="/reports/sample" className="mt-4 inline-block text-sm text-accent hover:underline">
              Open the sample report
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <Link href={`/reports/${r.id}`} className="min-w-0 flex-1 hover:text-accent">
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-xs text-muted">
                    {formatDate(r.createdAt)} · {r.competitorCount} competitors · {r.id}
                  </p>
                </Link>
                <button
                  type="button"
                  onClick={() => remove(r.id)}
                  className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-rose-500/10 hover:text-rose-200"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
