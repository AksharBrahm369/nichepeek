"use client";

import type { IntakeForm } from "@/lib/schemas/intake";
import type { AnalyzeEvent, AnalyzeStage, Report } from "@/lib/schemas/report";

interface Handlers {
  onProgress: (stage: AnalyzeStage, message: string) => void;
  onFound?: (name: string, url: string | null) => void;
}

/** Starts an analysis and reads the streamed progress until the report arrives. */
export async function requestAnalysis(form: IntakeForm, handlers: Handlers): Promise<Report> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });

  if (!response.ok || !response.body) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? `The analysis could not start (${response.status}).`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: true });

    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
      if (!line) continue;

      const event = JSON.parse(line) as AnalyzeEvent;
      if (event.type === "progress") handlers.onProgress(event.stage, event.message);
      if (event.type === "found") handlers.onFound?.(event.name, event.url);
      if (event.type === "error") throw new Error(event.message);
      if (event.type === "result") return event.report;
    }

    if (done) break;
  }

  throw new Error("The connection closed before the report was ready. Please try again.");
}
