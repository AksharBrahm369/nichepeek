import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { runReport, sweepStuckReports } from "@/lib/inngest/runReport";

export const runtime = "nodejs";
// The analysis step runs inside this request on Vercel; the default limit would cut it off.
export const maxDuration = 300;
export const { GET, POST, PUT } = serve({ client: inngest, functions: [runReport, sweepStuckReports] });

