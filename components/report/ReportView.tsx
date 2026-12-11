import type { Report } from "@/lib/schemas/report";
import { STAGE_LABELS } from "@/lib/schemas/intake";
import { formatDate } from "@/lib/utils/dates";
import { CompetitorCard } from "./CompetitorCard";
import { CompetitorTable } from "./CompetitorTable";
import { FeatureGridTable } from "./FeatureGridTable";
import { GapCard } from "./GapCard";
import { ReportActions } from "./ReportActions";
import { Section } from "./Section";
import { SourceTags } from "./SourceTags";

const SOURCE_TYPE_LABELS: Record<string, string> = {
  own_site: "Competitor's own site",
  search_result: "Search result",
  community: "Community",
  review_site: "Review site",
  article: "Article",
};

export function ReportView({ report }: { report: Report }) {
  const sources = new Map(report.sources.map((s) => [s.id, s]));
  const directThreats = report.competitors.filter((c) => c.similarity.band === "direct_threat").length;
  const fixNow = report.gaps.filter((g) => g.call === "fix_now").length;

  const stats = [
    { label: "Competitors verified", value: report.competitors.length },
    { label: "Direct threats", value: directThreats },
    { label: "Gaps to fix now", value: fixNow },
    { label: "Sources cited", value: report.sources.length },
  ];

  return (
    <div className="mx-auto max-w-6xl px-5 pb-10 pt-10">
      {report.meta.isSample && (
        <div className="no-print mb-6 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          This is a sample report with a fictional business and fictional competitors. It shows what a real report
          looks like.
        </div>
      )}

      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Competitor report</p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight">{report.intake.name}</h1>
          <p className="mt-2 text-muted">
            {report.intake.industry} · {report.intake.region} · {STAGE_LABELS[report.intake.stage]}
          </p>
          <p className="mt-1 text-xs text-muted">
            {report.meta.reportId} · {formatDate(report.meta.createdAt)}
          </p>
        </div>
        <ReportActions report={report} />
      </header>

      <section className="pt-8">
        <p className="max-w-3xl text-lg leading-relaxed">{report.summary}</p>
        <dl className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-line bg-surface p-5">
              <dt className="text-xs uppercase tracking-wide text-muted">{stat.label}</dt>
              <dd className="mt-1 text-3xl font-bold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Section id="answer" title="Your question, answered" subtitle={`“${report.answerToBiggestQuestion.question}”`}>
        <div className="rounded-2xl border border-accent/40 bg-accent/5 p-6 text-lg leading-relaxed">
          {report.answerToBiggestQuestion.answer}
          <SourceTags ids={report.answerToBiggestQuestion.sourceIds} sources={sources} />
        </div>
      </Section>

      <Section id="competitors" title="Who you compete with" subtitle="Sorted by how similar each one is to you, out of 10.">
        <CompetitorTable competitors={report.competitors} sources={sources} />
      </Section>

      <Section id="gaps" title="Gaps and what to do about them" subtitle="Each gap gets one call: fix now, leapfrog, add next or ignore.">
        {report.gaps.length ? (
          <div className="grid gap-4">
            {report.gaps.map((gap) => (
              <GapCard key={gap.id} gap={gap} sources={sources} />
            ))}
          </div>
        ) : (
          <p className="text-muted">No gaps could be backed by evidence from the competitors' pages.</p>
        )}
      </Section>

      {report.moreImportantThanGaps.length > 0 && (
        <Section id="priorities" title="More important than the gaps">
          <div className="grid gap-4 md:grid-cols-2">
            {report.moreImportantThanGaps.map((item) => (
              <div key={item.topic + item.point} className="print-break-inside-avoid rounded-2xl border border-line bg-surface p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">{item.topic}</p>
                <p className="mt-2 leading-relaxed">
                  {item.point}
                  <SourceTags ids={item.sourceIds} sources={sources} />
                </p>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section id="features" title="Feature comparison">
        <FeatureGridTable grid={report.featureGrid} competitors={report.competitors} ownName={report.intake.name} sources={sources} />
      </Section>

      <Section id="teardowns" title="Competitor teardowns" subtitle="What each one does, who it is for, and how it charges.">
        <div className="grid gap-5">
          {report.competitors.map((c) => (
            <CompetitorCard key={c.id} competitor={c} sources={sources} />
          ))}
        </div>
      </Section>

      <Section id="sources" title="Sources" subtitle="Every fact in this report links to one of these pages.">
        <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface text-sm">
          {report.sources.map((s) => (
            <li key={s.id} id={`source-${s.id}`} className="flex scroll-mt-24 flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3">
              <span className="w-8 font-semibold text-accent">{s.id}</span>
              <span className="min-w-0 flex-1">
                <span className="font-medium">{s.title}</span>
                <a href={s.url} target="_blank" rel="noreferrer" className="block break-all text-xs text-muted hover:text-accent">
                  {s.url}
                </a>
              </span>
              <span className="text-xs text-muted">
                {SOURCE_TYPE_LABELS[s.sourceType]} · checked {formatDate(s.checkedAt)}
              </span>
            </li>
          ))}
        </ol>
      </Section>

      {report.excluded.length > 0 && (
        <Section id="excluded" title="Not included" subtitle="These came up in the search but could not be verified, so they are left out.">
          <ul className="space-y-1.5 text-sm text-muted">
            {report.excluded.map((e) => (
              <li key={e.name}>
                <span className="text-ink">{e.name}</span>
                {e.url && <span> ({e.url.replace(/^https?:\/\//, "").replace(/\/$/, "")})</span>}: {e.reason}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="intake" title="Your answers">
        <dl className="grid gap-x-8 gap-y-4 rounded-2xl border border-line bg-surface p-6 text-sm md:grid-cols-2">
          <Answer label="What it does" value={report.intake.whatItDoes} />
          <Answer label="Problem it solves" value={report.intake.problem} />
          <Answer label="Target customer" value={report.intake.targetCustomer} />
          <Answer label="Price" value={report.intake.pricing} />
          <Answer label="Main features" value={report.intake.mainFeatures.join(", ")} />
          <Answer label="Website" value={report.intake.websiteUrl ?? "None"} />
          <Answer label="Competitors you named" value={report.intake.knownCompetitors.join(", ") || "None"} />
        </dl>
      </Section>
    </div>
  );
}

function Answer({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 leading-relaxed">{value}</dd>
    </div>
  );
}
