import type { Source } from "@/lib/schemas/report";

/** Collects sources and gives each a stable ID (S1, S2, ...). */
export class SourceRegistry {
  private byUrl = new Map<string, Source>();

  add(source: Omit<Source, "id">): Source {
    const existing = this.byUrl.get(source.url);
    if (existing) return existing;
    const created = { ...source, id: `S${this.byUrl.size + 1}` };
    this.byUrl.set(source.url, created);
    return created;
  }

  all(): Source[] {
    return [...this.byUrl.values()];
  }
}
