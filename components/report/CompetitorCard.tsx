import type { Competitor, Source } from "@/lib/schemas/report";
import { TYPE_LABELS } from "./labels";
import { SimilarityBar, SimilarityBreakdown } from "./SimilarityBar";
import { SourceTags, Unknown } from "./SourceTags";

interface Props {
  competitor: Competitor;
  sources: Map<string, Source>;
}

export function CompetitorCard({ competitor: c, sources }: Props) {
  return (
    <article id={`competitor-${c.id}`} className="print-break-inside-avoid scroll-mt-24 rounded-2xl border border-line bg-surface p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-semibold">{c.name}</h3>
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-muted">{TYPE_LABELS[c.type]}</span>
          </div>
          {c.productName !== c.name && <p className="text-sm text-muted">{c.productName}</p>}
          {c.websiteUrl && (
            <a href={c.websiteUrl} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">
              {c.websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
          )}
        </div>
        <div className="w-48">
          <SimilarityBar similarity={c.similarity} />
        </div>
      </header>

      <p className="mt-4 leading-relaxed">{c.description}</p>

      {c.positioningLine.value && (
        <blockquote className="mt-4 border-l-2 border-accent pl-4 text-muted">
          “{c.positioningLine.value}”
          <SourceTags ids={c.positioningLine.sourceIds} sources={sources} />
        </blockquote>
      )}

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Fact label="Who it is for">
          {c.targetAudience.value ? (
            <>
              {c.targetAudience.value}
              <SourceTags ids={c.targetAudience.sourceIds} sources={sources} />
            </>
          ) : (
            <Unknown />
          )}
        </Fact>
        <Fact label="Pricing">
          {c.pricing.value ? (
            <>
              {c.pricing.value}
              <SourceTags ids={c.pricing.sourceIds} sources={sources} />
            </>
          ) : (
            <Unknown />
          )}
        </Fact>
      </div>

      <Fact label="Main features" className="mt-5">
        {c.mainFeatures.value?.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {c.mainFeatures.value.map((feature) => (
              <span key={feature} className="rounded-lg bg-surface-2 px-2.5 py-1 text-sm">
                {feature}
              </span>
            ))}
            <SourceTags ids={c.mainFeatures.sourceIds} sources={sources} />
          </div>
        ) : (
          <Unknown />
        )}
      </Fact>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <PointList title="Strengths" tone="text-emerald-300" items={c.strengths} sources={sources} />
        <PointList title="Weaknesses" tone="text-rose-300" items={c.weaknesses} sources={sources} />
      </div>

      <div className="mt-6">
        <p className="mb-2 text-xs uppercase tracking-wide text-muted">How similar it is to you</p>
        <SimilarityBreakdown similarity={c.similarity} />
      </div>
    </article>
  );
}

function Fact({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-1 text-xs uppercase tracking-wide text-muted">{label}</p>
      <div className="text-sm leading-relaxed">{children}</div>
    </div>
  );
}

function PointList({
  title,
  tone,
  items,
  sources,
}: {
  title: string;
  tone: string;
  items: { value: string; sourceIds: string[] }[];
  sources: Map<string, Source>;
}) {
  return (
    <div>
      <p className={`mb-2 text-xs font-semibold uppercase tracking-wide ${tone}`}>{title}</p>
      {items.length ? (
        <ul className="space-y-1.5 text-sm">
          {items.map((item) => (
            <li key={item.value}>
              {item.value}
              <SourceTags ids={item.sourceIds} sources={sources} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm italic text-muted">None found in their pages</p>
      )}
    </div>
  );
}
