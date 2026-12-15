"use client";

import { useEffect, useState } from "react";
import { AnalysisProgress, type ProgressLine } from "@/components/intake/AnalysisProgress";
import type { AnalyzeStage, Report } from "@/lib/schemas/report";
import { ReportView } from "./ReportView";

interface Status { status: string; error: string | null; events: { stage: AnalyzeStage; message: string; created_at: string }[]; competitors: { name: string; websiteUrl: string | null }[]; report: Report | null; intake?: unknown; createdAt?: string }

export function ReportStatusView({ reportId, initial }: { reportId: string; initial: Status }) {
  const [status, setStatus] = useState(initial);
  useEffect(() => {
    if (status.status === "done" || status.status === "failed") return;
    const poll = async () => {
      const response = await fetch(`/api/reports/${reportId}/status`, { cache: "no-store", credentials: "include" });
      if (response.ok) setStatus(await response.json() as Status);
    };
    void poll();
    const timer = setInterval(() => void poll(), 2_000);
    return () => clearInterval(timer);
  }, [reportId, status.status]);
  if (status.status === "done" && status.report) return <ReportView report={status.report} />;
  if (status.status === "failed") return <div className="mx-auto max-w-2xl px-5 pt-20"><h1 className="text-[2.4rem]">The report did not finish</h1><p className="mt-3 text-ink-2">{status.error ?? "Please try again."}</p><p className="mt-2 text-ink-2">Your credit has been refunded.</p><button className="btn btn-primary mt-6" onClick={() => { if (status.intake) window.localStorage.setItem("nichepeek.intake-draft", JSON.stringify(status.intake)); window.location.href = "/#start"; }}>Try again</button></div>;
  if (status.status === "queued" && status.createdAt && Date.now() - Date.parse(status.createdAt) > 60_000 && status.events.length <= 1) {
    console.error(`[report] ${reportId} has been queued for over 60 seconds without worker events`);
    return <div className="mx-auto max-w-2xl px-5 pt-20"><h1 className="text-[2.2rem]">The report has not started yet</h1><p className="mt-3 text-ink-2">Our background worker may be offline.</p></div>;
  }
  const lines: ProgressLine[] = status.events.map((event) => ({ stage: event.stage, message: event.message, at: Date.parse(event.created_at) }));
  return <AnalysisProgress stage={lines.at(-1)?.stage ?? "plan"} lines={lines} found={status.competitors.map((competitor) => ({ name: competitor.name, url: competitor.websiteUrl }))} />;
}
