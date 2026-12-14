import "server-only";

import type { Report } from "@/lib/schemas/report";
import type { Intake } from "@/lib/schemas/intake";
import { reportSchema } from "@/lib/schemas/report";
import type { ReportLoader, ReportPersistence } from "@/lib/reportPersistence";
import type { createClient } from "@/lib/supabase/server";

type AdminClient = ReturnType<typeof import("@/lib/supabase/admin").createAdminClient>;
type SessionClient = Awaited<ReturnType<typeof createClient>>;

export function createReportPersistence(client: AdminClient): ReportPersistence {
  return {
    async useCredit(userId) {
      const { data, error } = await client.rpc("use_credit", { p_user_id: userId });
      if (error) throw new Error(`Could not use a report credit: ${error.message}`);
      return data === true;
    },
    async createRunningReport(userId: string, intake: Intake, startedAt: string) {
      const { data, error } = await client
        .from("reports")
        .insert({
          user_id: userId,
          status: "running",
          business_name: intake.name,
          intake,
          started_at: startedAt,
        })
        .select("id")
        .single();
      if (error) throw new Error(`Could not create the report: ${error.message}`);
      return data.id;
    },
    async finishReport(reportId: string, report: Report, finishedAt: string) {
      const { error } = await client
        .from("reports")
        .update({ status: "done", result: report, finished_at: finishedAt, error: null })
        .eq("id", reportId)
        .select("id")
        .single();
      if (error) throw new Error(`Could not save the finished report: ${error.message}`);
    },
    async failReport(reportId: string, message: string, finishedAt: string) {
      const { error } = await client
        .from("reports")
        .update({ status: "failed", error: message, finished_at: finishedAt })
        .eq("id", reportId)
        .select("id")
        .single();
      if (error) throw new Error(`Could not mark the report as failed: ${error.message}`);
    },
    async refundCredit(reportId: string) {
      const { data, error } = await client.rpc("refund_credit", { p_report_id: reportId });
      if (error) throw new Error(`Could not refund the report credit: ${error.message}`);
      return data === true;
    },
    async importReports(userId: string, reports: Report[]) {
      if (!reports.length) return;
      const { error } = await client.from("reports").insert(
        reports.map((report) => ({
          user_id: userId,
          status: "done",
          business_name: report.intake.name,
          intake: report.intake,
          result: report,
          created_at: report.meta.createdAt,
          started_at: report.meta.createdAt,
          finished_at: report.meta.createdAt,
        })),
      );
      if (error) throw new Error(`Could not import reports: ${error.message}`);
    },
  };
}

export function createReportLoader(client: SessionClient): ReportLoader {
  return {
    async loadReport(reportId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId)) {
        return null;
      }
      const { data, error } = await client
        .from("reports")
        .select("result")
        .eq("id", reportId)
        .eq("status", "done")
        .maybeSingle();
      if (error) throw new Error(`Could not load the report: ${error.message}`);
      if (!data) return null;
      const parsed = reportSchema.safeParse(data.result);
      return parsed.success ? parsed.data : null;
    },
  };
}
