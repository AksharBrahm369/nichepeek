import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { runReport, sweepStuckReports } from "@/lib/inngest/runReport";

export const runtime = "nodejs";
export const { GET, POST, PUT } = serve({ client: inngest, functions: [runReport, sweepStuckReports] });

