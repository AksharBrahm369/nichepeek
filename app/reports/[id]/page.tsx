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
    void (async () => {
      const report = id === "sample" ? reportSchema.parse(sample) : (recallReport(id) ?? await loadReport(id));
      setState(report ? { status: "ready", report } : { status: "missing" });
      if (report) document.title = `${report.intake.name}: who you're up against | NichePeek`;
    })();
  }, [id]);

  if (state.status === "loading") {
    return <p className="mx-auto max-w-6xl px-5 pt-16 text-ink-2">Opening the report</p>;
  }

  if (state.status === "missing") {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-20">
        <h1 className="text-[2.4rem]">We can't find that report</h1>
        <p className="mt-3 text-ink-2">
          Reports are kept in the browser they were made in. This one isn't in this browser, or it was deleted.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/reports" className="btn btn-quiet">
            Go to my reports
          </Link>
          <Link href="/#start" className="btn btn-primary">
            Start a new report
          </Link>
        </div>
      </div>
    );
  }

  return <ReportView report={state.report} />;
}
