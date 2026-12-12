"use client";

import { reportSchema, type Report } from "@/lib/schemas/report";
import { getBrowserOwnerId, supabase } from "@/lib/supabase";

const INDEX_KEY = "nichepeek.reports";
const reportKey = (id: string) => `nichepeek.report.${id}`;

export interface SavedReportSummary {
  id: string;
  name: string;
  createdAt: string;
  competitorCount: number;
}

// Browser storage can be full, disabled or unavailable, so every access is guarded.

export async function saveReport(report: Report): Promise<boolean> {
  if (supabase) {
    const { error } = await supabase.from("reports").upsert({
      id: report.meta.reportId,
      owner_id: getBrowserOwnerId(),
      name: report.intake.name,
      created_at: report.meta.createdAt,
      competitor_count: report.competitors.length,
      report,
    });
    if (!error) return true;
    console.warn("[supabase] Could not save report; using browser storage", error.message);
  }
  try {
    localStorage.setItem(reportKey(report.meta.reportId), JSON.stringify(report));
    const index = (await listReports()).filter((r) => r.id !== report.meta.reportId);
    index.unshift({
      id: report.meta.reportId,
      name: report.intake.name,
      createdAt: report.meta.createdAt,
      competitorCount: report.competitors.length,
    });
    localStorage.setItem(INDEX_KEY, JSON.stringify(index.slice(0, 50)));
    return true;
  } catch {
    return false;
  }
}

export async function loadReport(id: string): Promise<Report | null> {
  if (supabase) {
    const { data, error } = await supabase.from("reports").select("report").eq("id", id).eq("owner_id", getBrowserOwnerId()).maybeSingle();
    if (!error && data?.report) {
      const parsed = reportSchema.safeParse(data.report);
      if (parsed.success) return parsed.data;
    }
  }
  try {
    const raw = localStorage.getItem(reportKey(id));
    if (!raw) return null;
    const parsed = reportSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function listReports(): Promise<SavedReportSummary[]> {
  if (supabase) {
    const { data, error } = await supabase.from("reports").select("id,name,created_at,competitor_count").eq("owner_id", getBrowserOwnerId()).order("created_at", { ascending: false }).limit(50);
    if (!error && data) return data.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, competitorCount: r.competitor_count }));
  }
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    return raw ? (JSON.parse(raw) as SavedReportSummary[]) : [];
  } catch {
    return [];
  }
}

export async function deleteReport(id: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from("reports").delete().eq("id", id).eq("owner_id", getBrowserOwnerId());
    if (!error) return;
  }
  try {
    localStorage.removeItem(reportKey(id));
    localStorage.setItem(INDEX_KEY, JSON.stringify((await listReports()).filter((r) => r.id !== id)));
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}
