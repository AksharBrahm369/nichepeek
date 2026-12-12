"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { deleteReport, listReports, type SavedReportSummary } from "@/lib/storage";
import { formatDate } from "@/lib/utils/dates";

export default function ReportsPage() {
  const [reports, setReports] = useState<SavedReportSummary[] | null>(null);

  useEffect(() => {
    void listReports().then(setReports);
  }, []);

  function remove(id: string, name: string) {
    if (!window.confirm(`Delete the report for ${name}? This can't be undone.`)) return;
    void deleteReport(id).then(() => listReports().then(setReports));
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pt-14">
      <h1 className="text-[2.6rem]">My reports</h1>
      <p className="mt-2 text-ink-2">Reports are kept in this browser. Use "Download the data" on a report to keep a copy elsewhere.</p>

      <div className="mt-10">
        {reports === null ? (
          <p className="text-ink-2">Loading your reports</p>
        ) : reports.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-rule bg-card p-10">
            <p className="font-display text-[1.3rem] font-bold">No reports yet</p>
            <p className="mt-1 text-ink-2">Your first one takes a few minutes. Meanwhile, the sample shows what you'll get.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/#start" className="btn btn-primary">
                Start a report
              </Link>
              <Link href="/reports/sample" className="btn btn-quiet">
                Read the sample
              </Link>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-rule rounded-[14px] border border-rule bg-card">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <Link href={`/reports/${r.id}`} className="group min-w-0 flex-1">
                  <p className="font-display text-[1.2rem] font-bold group-hover:text-cobalt">{r.name}</p>
                  <p className="text-[0.92rem] text-ink-2">
                    {formatDate(r.createdAt)}, {r.competitorCount} competitors
                  </p>
                </Link>
                <button type="button" onClick={() => remove(r.id, r.name)} className="rounded-lg px-3 py-1.5 text-[0.92rem] text-ink-2 hover:bg-paper hover:text-risk">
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
