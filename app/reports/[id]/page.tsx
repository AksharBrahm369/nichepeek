"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ReportView } from "@/components/report/ReportView";
import { reportSchema, type Report } from "@/lib/schemas/report";
import { loadReport } from "@/lib/storage";
import { recallReport } from "@/lib/reportMemory";
import sample from "@/data/samples/sample-report.json";

type State = { status: "loading" } | { status: "ready"; report: Report } | { status: "missing" };

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const report = id === "sample" ? reportSchema.parse(sample) : (recallReport(id) ?? loadReport(id));
    setState(report ? { status: "ready", report } : { status: "missing" });
    if (report) document.title = `${report.intake.name}: competitor report | NichePeek`;
  }, [id]);

  if (state.status === "loading") {
    return <p className="mx-auto max-w-6xl px-5 pt-16 text-muted">Loading report…</p>;
  }

  if (state.status === "missing") {
    return (
      <div className="mx-auto max-w-xl px-5 pt-20 text-center">
        <h1 className="text-2xl font-bold">Report not found</h1>
        <p className="mt-3 text-muted">
          Reports are saved in the browser where they were created. This one is not in this browser.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/reports" className="rounded-xl border border-line px-5 py-2.5 hover:border-accent">
            My reports
          </Link>
          <Link href="/#analyze" className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-accent-ink">
            New analysis
          </Link>
        </div>
      </div>
    );
  }

  return <ReportView report={state.report} />;
}
