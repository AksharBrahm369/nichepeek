import type { Competitor } from "@/lib/schemas/report";
import { Cite } from "./Sources";

export function UserVoices({ competitors }: { competitors: Competitor[] }) {
  const all = competitors.flatMap((c) => c.customerVoice.map((v) => ({ ...v, name: c.name })));
  const complaints = all.filter((v) => v.sentiment === "complaint");
  const praise = all.filter((v) => v.sentiment === "praise");

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <VoiceColumn title="Complaints" note="Problems their users have. These are your openings." items={complaints} color="var(--risk)" />
      <VoiceColumn title="Praise" note="What their users like. You need to match these." items={praise} color="var(--good)" />
    </div>
  );
}

function VoiceColumn({ title, note, items, color }: { title: string; note: string; items: { quote: string; sourceId: string; name: string }[]; color: string }) {
  return (
    <section>
      <h3 className="text-[1.2rem]" style={{ color }}>
        {title}
      </h3>
      <p className="text-[0.92rem] text-ink-2">{note}</p>
      {items.length ? (
        <ul className="mt-4 space-y-4">
          {items.map((v) => (
            <li key={v.quote} className="avoid-break">
              <blockquote className="font-display text-[1.12rem] leading-snug">
                “{v.quote}”
                <Cite ids={[v.sourceId]} quote={v.quote} />
              </blockquote>
              <p className="mt-1 text-[0.88rem] text-ink-2">About {v.name}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-ink-2">None found in public reviews.</p>
      )}
    </section>
  );
}
