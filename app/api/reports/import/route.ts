import { reportSchema } from "@/lib/schemas/report";
import { importReports } from "@/lib/reportPersistence";
import { createAdminClient } from "@/lib/supabase/admin";
import { createReportPersistence } from "@/lib/supabase/reportPersistence";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const sessionClient = await createClient();
  const { data: { user }, error: authError } = await sessionClient.auth.getUser();
  if (authError || !user) {
    return Response.json({ error: "Sign in before importing reports." }, { status: 401 });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json(
      { error: "The server is missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local and restart." },
      { status: 503 },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !("reports" in body) || !Array.isArray(body.reports)) {
    return Response.json({ error: "The report import was invalid." }, { status: 400 });
  }
  if (body.reports.length > 50) {
    return Response.json({ error: "Import up to 50 reports at a time." }, { status: 400 });
  }
  const reports = [];
  for (const candidate of body.reports) {
    const parsed = reportSchema.safeParse(candidate);
    if (!parsed.success) {
      return Response.json({ error: "One or more saved reports are invalid." }, { status: 400 });
    }
    reports.push(parsed.data);
  }

  try {
    await importReports(
      createReportPersistence(createAdminClient()),
      user.id,
      reports,
    );
    return Response.json({ imported: reports.length });
  } catch (error) {
    console.error("[reports/import]", error);
    return Response.json({ error: "The reports could not be imported. Please try again." }, { status: 500 });
  }
}
