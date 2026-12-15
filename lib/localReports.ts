import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Report } from "@/lib/schemas/report";

// Files, not a Map: in `next dev` the API route and the page get separate module copies.
const dir = join(tmpdir(), "nichepeek-local-reports");
const fileFor = (id: string) => (/^[0-9a-f-]{36}$/i.test(id) ? join(dir, `${id}.json`) : null);

export function saveLocalReport(id: string, report: Report): void {
  const file = fileFor(id);
  if (!file) return;
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(report));
}

export function getLocalReport(id: string): Report | null {
  const file = fileFor(id);
  if (!file) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Report;
  } catch {
    return null;
  }
}
