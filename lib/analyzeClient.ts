"use client";

import type { IntakeForm } from "@/lib/schemas/intake";

export async function requestAnalysis(form: IntakeForm, _legacyHandlers?: unknown): Promise<{ reportId: string }> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });
  const data = (await response.json().catch(() => null)) as { reportId?: string; error?: string } | null;
  if (!response.ok || !data?.reportId) throw new Error(data?.error ?? `The report could not be queued (${response.status}).`);
  return { reportId: data.reportId };
}
