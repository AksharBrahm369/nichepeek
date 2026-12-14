"use client";

import type { IntakeForm } from "@/lib/schemas/intake";
import type { AnalyzeEvent, AnalyzeStage, Report } from "@/lib/schemas/report";

interface Handlers {
  onProgress: (stage: AnalyzeStage, message: string) => void;
  onFound?: (name: string, url: string | null) => void;
}

/** Starts an analysis and reads the streamed progress until the report arrives. */
export async function requestAnalysis(form: IntakeForm, handlers: Handlers): Promise<{ id: string; report: Report }> {
  let response: Response;
  try {
    response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
  } catch (error) {
    if (isNetworkError(error)) throw interruptedConnectionError();
    throw error;
  }

  if (!response.ok || !response.body) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? `The analysis could not start (${response.status}).`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: { id: string; report: Report } | null = null;

  function processLine(rawLine: string) {
    const line = rawLine.trim();
    if (!line) return;
    const event = JSON.parse(line) as AnalyzeEvent;
    if (event.type === "progress") handlers.onProgress(event.stage, event.message);
    if (event.type === "found") handlers.onFound?.(event.name, event.url);
    if (event.type === "error") throw new Error(event.message);
    if (event.type === "result") result = { id: event.id, report: event.report };
  }

  while (true) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch (error) {
      if (isNetworkError(error)) throw interruptedConnectionError();
      throw error;
    }
    const { done, value } = chunk;
    if (value) buffer += decoder.decode(value, { stream: true });

    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
      processLine(line);
      if (result) return result;
    }

    if (done) {
      buffer += decoder.decode();
      processLine(buffer);
      if (result) return result;
      break;
    }
  }

  throw new Error("The connection closed before we could confirm the report. Check My reports before starting another so you don't use another credit.");
}

function isNetworkError(error: unknown): boolean {
  return error instanceof Error
    && /network|fetch failed|failed to fetch|connection reset|socket hang up/i.test(error.message);
}

function interruptedConnectionError(): Error {
  return new Error("The connection was interrupted. Check My reports before starting another; the report may have completed before the connection dropped.");
}
