import type { Source } from "@/lib/schemas/report";
import { formatDate } from "@/lib/utils/dates";

interface Props {
  ids: string[];
  sources: Map<string, Source>;
}

/** Small links to the sources behind a fact. Each points to the source list at the end of the report. */
export function SourceTags({ ids, sources }: Props) {
  if (ids.length === 0) return null;
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {ids.map((id) => {
        const source = sources.get(id);
        return (
          <a
            key={id}
            href={`#source-${id}`}
            title={source ? `${source.title}\n${source.url}\nChecked ${formatDate(source.checkedAt)}` : id}
            className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent ring-1 ring-accent/30 hover:bg-accent/20"
          >
            {id}
          </a>
        );
      })}
    </span>
  );
}

export function Unknown() {
  return <span className="italic text-muted">Unknown</span>;
}
