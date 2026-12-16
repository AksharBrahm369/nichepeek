import { inngest } from "@/lib/inngest/client";
import { getAiConfig } from "@/lib/ai/config";
import { intakeFormSchema, toIntake } from "@/lib/schemas/intake";
import { failReport, reserveReport } from "@/lib/reportPersistence";
import { isSearchConfigured } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createReportPersistence } from "@/lib/supabase/reportPersistence";
import { runAnalysis } from "@/lib/analysis/pipeline";
import { saveLocalReport } from "@/lib/localReports";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const localCheck = isLocalhost(request);
  const session = localCheck ? null : await createClient();
  const { data: { user }, error: authError } = session
    ? await session.auth.getUser()
    : { data: { user: null }, error: null };
  if ((authError || !user) && !localCheck) return Response.json({ error: "Sign in before starting a report." }, { status: 401 });
  const missing: string[] = [];
  if (!localCheck && !process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!isSearchConfigured()) missing.push("SERPER_API_KEY (or TAVILY_API_KEY)");
  if (!getAiConfig()) missing.push("GEMINI_API_KEY or ANTHROPIC_API_KEY");
  if (missing.length) return Response.json({ error: `The server is missing: ${missing.join(", ")}.` }, { status: 503 });
  const parsed = intakeFormSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Some answers are missing or invalid.", issues: parsed.error.flatten().fieldErrors }, { status: 400 });
  const intake = toIntake(parsed.data);
  if (localCheck && !user) {
    const reportId = randomUUID();
    const report = await runAnalysis(intake, { progress: () => { }, found: () => { } });
    saveLocalReport(reportId, report);
    return Response.json({ reportId }, { status: 202 });
  }
  if (!user) return Response.json({ error: "Sign in before starting a report." }, { status: 401 });
  const persistence = createReportPersistence(createAdminClient());
  let reportId: string | null = null;
  try {
    reportId = isAdminEmail(user.email)
      ? await persistence.createRunningReport(user.id, intake, new Date().toISOString())
      : await reserveReport(persistence, user.id, intake);
    if (!reportId) return Response.json({ error: "You have no reports left. Buy a report to continue." }, { status: 402 });
    await createAdminClient().from("report_events").insert({ report_id: reportId, stage: "plan", message: "Report queued" });
    await inngest.send({ name: "report/requested", data: { reportId, userId: user.id } });
    return Response.json({ reportId }, { status: 202 });
  } catch (error) {
    console.error("[analyze] could not queue report", error);
    if (reportId) await failReport(persistence, reportId, "The report could not be queued. Your credit has been refunded.").catch(() => { });
    const detail = error instanceof Error ? error.message : "";
    const hint = /event key|signing|inngest/i.test(detail)
      ? "The background worker is not connected (INNGEST_EVENT_KEY is missing on the server)."
      : "The report could not be queued. Your credit has been refunded.";
    return Response.json({ error: hint }, { status: 500 });
  }
}

function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const raw = process.env.ADMIN_EMAILS ?? "";
  const admins = raw.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  return admins.includes(email.trim().toLowerCase());
}

function isLocalhost(request: Request): boolean {
  if (process.env.NODE_ENV === "production") return false;
  const host = request.headers.get("host")?.split(":")[0].toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}
