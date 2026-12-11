import { runAnalysis } from "@/lib/analysis/pipeline";
import { getAiConfig } from "@/lib/ai/config";
import { intakeFormSchema, toIntake } from "@/lib/schemas/intake";
import type { AnalyzeEvent } from "@/lib/schemas/report";
import { isSearchConfigured } from "@/lib/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A full analysis makes several searches, page reads and AI calls.
export const maxDuration = 300;

export async function POST(request: Request) {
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

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnalyzeEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // The client disconnected; keep going quietly.
        }
      };

      try {
        const report = await runAnalysis(intake, {
          progress: (stage, message) => send({ type: "progress", stage, message }),
          found: (name, url) => send({ type: "found", name, url }),
        });
        send({ type: "result", report });
      } catch (error) {
        console.error("[analyze]", error);
        send({ type: "error", message: friendlyError(error) });
      } finally {
        controller.close();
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
  if (!isSearchConfigured()) missing.push("SERPER_API_KEY (or TAVILY_API_KEY)");
  if (!getAiConfig()) {
    missing.push(process.env.AI_PROVIDER === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY");
  }
  return missing;
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Something went wrong.";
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
