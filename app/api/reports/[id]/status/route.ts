import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in before viewing this report." }, { status: 401 });
  const { data: report, error } = await supabase.from("reports").select("id,status,error,result,intake,created_at").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error || !report) return Response.json({ error: "Report not found." }, { status: 404 });
  const { data: events } = await supabase.from("report_events").select("stage,message,created_at").eq("report_id", id).order("id", { ascending: true });
  const result = report.result as { competitors?: { name: string; websiteUrl: string | null }[] } | null;
  return Response.json({ status: report.status, error: report.error, events: events ?? [], competitors: result?.competitors ?? [], report: report.result, intake: report.intake, createdAt: report.created_at });
}

