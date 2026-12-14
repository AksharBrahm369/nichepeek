import { runAnalysis } from "@/lib/analysis/pipeline";
import { getAiConfig } from "@/lib/ai/config";
import { withAnalysisDeadline } from "@/lib/ai/deadline";
import { intakeFormSchema, toIntake } from "@/lib/schemas/intake";
import type { AnalyzeEvent, AnalyzeStage } from "@/lib/schemas/report";
import { failReport, reserveReport, saveReport } from "@/lib/reportPersistence";
import { isSearchConfigured } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createReportPersistence } from "@/lib/supabase/reportPersistence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A full analysis makes several searches, page reads and AI calls.
export const maxDuration = 300;
const ANALYSIS_DEADLINE_MS = 240_000;

export async function POST(request: Request) {
  const sessionClient = await createClient();
  const { data: { user }, error: authError } = await sessionClient.auth.getUser();
  if (authError) {
    return Response.json({ error: "Could not verify your sign-in. Please try again." }, { status: 401 });
  }
  if (!user) {
    return Response.json({ error: "Sign in before starting a report." }, { status: 401 });
  }

  const missing = missingConfig();
  if (missing.length) {
    return Response.json(
      { error: `The server is missing: ${missing.join(", ")}. Add them to .env.local and restart.` },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = intakeFormSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Some answers are missing or invalid.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }
  const intake = toIntake(parsed.data);

  let persistence;
  let reportId: string | null;
  try {
    persistence = createReportPersistence(createAdminClient());
    reportId = await reserveReport(persistence, user.id, intake);
  } catch (error) {
    console.error("[analyze] Could not reserve report", error);
    return Response.json({ error: "The report could not be started. Please try again." }, { status: 500 });
  }
  if (!reportId) {
    return Response.json({ error: "You have no reports left. Buy a report to continue." }, { status: 402 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let currentStage: AnalyzeStage = "plan";
      let currentMessage = "Starting the analysis";
      const send = (event: AnalyzeEvent) => {
        const chunk = encoder.encode(`${JSON.stringify(event)}\n`);
        try {
          controller.enqueue(chunk);
        } catch {
          // The client disconnected; keep going quietly.
        }
      };
      const keepAlive = setInterval(() => {
        send({ type: "progress", stage: currentStage, message: `Still working: ${currentMessage}` });
      }, 15_000);

      try {
        const report = await withAnalysisDeadline(ANALYSIS_DEADLINE_MS, () =>
          runAnalysis(intake, {
            progress: (stage, message) => {
              currentStage = stage;
              currentMessage = message;
              send({ type: "progress", stage, message });
            },
            found: (name, url) => send({ type: "found", name, url }),
          }),
        );
        await saveReport(persistence, reportId, report);
        send({ type: "result", id: reportId, report });
      } catch (error) {
        console.error("[analyze]", error);
        const message = friendlyError(error);
        try {
          await failReport(persistence, reportId, message);
          send({ type: "error", message });
        } catch (persistenceError) {
          console.error("[analyze] Could not mark failed report or refund its credit", persistenceError);
          send({ type: "error", message: "The report could not be completed or its credit updated. Please contact support." });
        }
      } finally {
        clearInterval(keepAlive);
        try {
          controller.close();
        } catch {
          // The client may have disconnected while analysis continued to save.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

function missingConfig(): string[] {
  const missing: string[] = [];
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!isSearchConfigured()) missing.push("SERPER_API_KEY (or TAVILY_API_KEY)");
  if (!getAiConfig()) {
    missing.push(process.env.AI_PROVIDER === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY");
  }
  return missing;
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  if (/network|fetch failed|failed to fetch|connection reset|socket hang up/i.test(message)) {
    return "A temporary network problem interrupted the analysis. Your credit has been refunded; please try again.";
  }
  if (/analysis deadline exceeded/i.test(message)) {
    return "This analysis took too long to finish. Your credit has been refunded; please try again.";
  }
  if (/\(401\)|\(403\)/.test(message)) return "An API key was rejected. Check the keys in .env.local.";
  if (/\((429|503)\)/.test(message)) {
    const retry = message.match(/Retry after (\d+) seconds\./)?.[1];
    return retry
      ? `An API rate limit was reached. Try again in ${retry} seconds.`
      : "An API rate limit was reached. Gemini did not provide an exact reset time; try again shortly.";
  }
  if (/timeout|aborted/i.test(message)) return "A service took too long to respond. Please try again.";
  return message;
}
