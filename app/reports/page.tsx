import Link from "next/link";
import { redirect } from "next/navigation";
import { ImportReportsBanner } from "@/components/layout/ImportReportsBanner";
import { formatDate } from "@/lib/utils/dates";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
  const localTesting = process.env.NODE_ENV !== "production" && (host === "localhost" || host === "127.0.0.1" || host === "[::1]");
  if (!user && !localTesting) redirect("/login?next=%2Freports");

  if (!user && localTesting) {
    return (
      <div className="mx-auto max-w-3xl px-5 pt-14">
        <h1 className="text-[2.6rem]">Local reports</h1>
        <p className="mt-2 text-ink-2">Sign-in is disabled for localhost testing.</p>
        <div className="mt-10 rounded-[14px] border border-dashed border-rule bg-card p-10">
          <p className="font-display text-[1.3rem] font-bold">No saved local reports</p>
          <p className="mt-1 text-ink-2">Start a report from the home page. Local reports are temporary.</p>
          <Link href="/#start" className="btn btn-primary mt-5">Start a report</Link>
        </div>
      </div>
    );
  }

  const { data: reports, error } = await supabase
    .from("reports")
    .select("id,business_name,created_at,status,result")
    .order("created_at", { ascending: false });

  return (
    <div className="mx-auto max-w-3xl px-5 pt-14">
      <h1 className="text-[2.6rem]">My reports</h1>
      <p className="mt-2 text-ink-2">Your reports are saved to your account.</p>

      <div className="mt-10">
        <ImportReportsBanner />
        {error ? (
          <p role="alert" className="rounded-[14px] border border-risk/40 bg-card p-5 text-risk">
            Your reports could not be loaded. Please try again.
          </p>
        ) : !reports?.length ? (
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
            {reports.map((report) => {
              const competitorCount = Array.isArray(report.result?.competitors) ? report.result.competitors.length : null;
              return (
                <li key={report.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <Link href={`/reports/${report.id}`} className="group min-w-0 flex-1">
                    <p className="font-display text-[1.2rem] font-bold group-hover:text-cobalt">{report.business_name}</p>
                    <p className="text-[0.92rem] text-ink-2">
                      {formatDate(report.created_at)}
                      {report.status === "done" && competitorCount !== null ? `, ${competitorCount} competitors` : ` · ${statusLabel(report.status)}`}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function statusLabel(status: string): string {
  if (status === "running" || status === "queued") return "In progress";
  if (status === "failed") return "Did not finish";
  return "Report ready";
}
