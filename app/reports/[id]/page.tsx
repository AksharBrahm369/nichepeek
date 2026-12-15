import Link from "next/link";
import { ReportView } from "@/components/report/ReportView";
import sample from "@/data/samples/sample-report.json";
import { reportSchema } from "@/lib/schemas/report";
import { createClient } from "@/lib/supabase/server";
import { getLocalReport } from "@/lib/localReports";
import { LocalReportView } from "@/components/report/LocalReportView";
import { ReportStatusView } from "@/components/report/ReportStatusView";

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "sample") {
    return <ReportView report={reportSchema.parse(sample)} />;
  }
  if (id === "local") return <LocalReportView />;

  // Development-only reports do not require a Supabase session.
  if (process.env.NODE_ENV !== "production") {
    const localReport = getLocalReport(id);
    if (localReport) return <ReportView report={localReport} />;
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return <MissingReport />;
  }

  const { data: row } = await supabase.from("reports").select("id,status,error,result,intake,created_at").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!row) return <MissingReport />;
  if (row.status === "done" && row.result) return <ReportView report={reportSchema.parse(row.result)} />;
  const { data: events } = await supabase.from("report_events").select("stage,message,created_at").eq("report_id", id).order("id", { ascending: true });
  return <ReportStatusView reportId={id} initial={{ status: row.status, error: row.error, events: events ?? [], competitors: [], report: null, intake: row.intake, createdAt: row.created_at }} />;
}

function MissingReport() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-20">
      <h1 className="text-[2.4rem]">We can't find that report</h1>
      <p className="mt-3 text-ink-2">
        This report may have been deleted, or it may belong to another account.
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
