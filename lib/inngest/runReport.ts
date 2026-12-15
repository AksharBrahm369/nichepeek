import { inngest } from "./client";
import { runAnalysis } from "@/lib/analysis/pipeline";
import { createAdminClient } from "@/lib/supabase/admin";
import { createReportPersistence } from "@/lib/supabase/reportPersistence";
import { failReport, saveReport } from "@/lib/reportPersistence";

export const runReport = inngest.createFunction(
  { id: "run-report", retries: 0, concurrency: { limit: 2, key: "event.data.userId" }, triggers: [{ event: "report/requested" }] },
  async ({ event, step }) => {
    const { reportId, userId } = event.data as { reportId: string; userId: string };
    const persistence = createReportPersistence(createAdminClient());
    const progress = async (stage: Parameters<NonNullable<Parameters<typeof runAnalysis>[1]["progress"]>>[0], message: string) => {
      await createAdminClient().from("report_events").insert({ report_id: reportId, stage, message });
    };

    await step.run("mark-running", async () => {
      await createAdminClient().from("reports").update({ status: "running", started_at: new Date().toISOString() }).eq("id", reportId).eq("user_id", userId);
      await progress("plan", "Starting the analysis");
    });

    try {
      const report = await step.run("run-analysis", async () => runAnalysis({ ...(await loadIntake(reportId)) }, {
        progress: (stage, message) => { void progress(stage, message); },
        found: (name, url) => { void progress("verify", `Confirmed ${name}${url ? ` at ${url}` : ""}`); },
      }));
      await step.run("finish", async () => saveReport(persistence, reportId, report));
      return { reportId, status: "done" };
    } catch (error) {
      const message = error instanceof Error && /429|rate limit|quota/i.test(error.message)
        ? "The AI service is busy right now. Please try again in a few minutes."
        : error instanceof Error && /website|fetch|read|open|timeout/i.test(error.message)
          ? "We could not open any competitor websites."
          : "The report could not be completed. Your credit has been refunded.";
      await step.run("fail-and-refund", async () => failReport(persistence, reportId, message));
      throw error;
    }
  },
);

export const sweepStuckReports = inngest.createFunction(
  { id: "sweep-stuck-reports", retries: 2, triggers: [{ cron: "*/10 * * * *" }] },
  async ({ step }) => step.run("fail-stuck-reports", async () => {
    const admin = createAdminClient();
    const cutoff = new Date(Date.now() - 15 * 60_000).toISOString();
    const { data: reports, error } = await admin.from("reports").select("id").in("status", ["queued", "running"]).lt("created_at", cutoff);
    if (error) throw error;
    const persistence = createReportPersistence(admin);
    for (const report of reports ?? []) {
      console.error(`[sweeper] failing stuck report ${report.id}`);
      await failReport(persistence, report.id, "This report took too long. Your credit has been refunded.");
      await admin.from("report_events").insert({ report_id: report.id, stage: "validate", message: "Report marked failed by the stuck-report sweeper" });
    }
    return { failed: reports?.length ?? 0 };
  }),
);

async function loadIntake(reportId: string) {
  const { data, error } = await createAdminClient().from("reports").select("intake").eq("id", reportId).single();
  if (error || !data) throw new Error("The queued report could not be loaded");
  return data.intake as Parameters<typeof runAnalysis>[0];
}

