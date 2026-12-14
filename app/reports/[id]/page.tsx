import Link from "next/link";
import { ReportView } from "@/components/report/ReportView";
import sample from "@/data/samples/sample-report.json";
import { reportSchema } from "@/lib/schemas/report";
import { loadReport } from "@/lib/reportPersistence";
import { createClient } from "@/lib/supabase/server";
import { createReportLoader } from "@/lib/supabase/reportPersistence";

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "sample") {
    return <ReportView report={reportSchema.parse(sample)} />;
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return <MissingReport />;
  }

  const report = await loadReport(createReportLoader(supabase), id);
  return report ? <ReportView report={report} /> : <MissingReport />;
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
