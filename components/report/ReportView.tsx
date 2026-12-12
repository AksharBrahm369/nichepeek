"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { Report } from "@/lib/schemas/report";
import { STAGE_LABELS } from "@/lib/schemas/intake";
import { formatDate } from "@/lib/utils/dates";
import { ActionPlan } from "./ActionPlan";
import { CompetitorList } from "./CompetitorList";
import { FeatureTable } from "./FeatureTable";
import { MarketMap } from "./MarketMap";
import { ReportActions } from "./ReportActions";
import { SourceList } from "./SourceList";
import { buildSourceIndex, Cite, SourcesProvider } from "./Sources";
import { UserVoices } from "./UserVoices";

export function ReportView({ report }: { report: Report }) {
  const index = useMemo(() => buildSourceIndex(report), [report]);
  const hasVoices = report.competitors.some((c) => c.customerVoice.length > 0);
  const ownPages = report.meta.pagesRead ?? report.competitors.reduce((n, c) => n + c.pagesRead, 0);

  const sections = [
    { id: "short", label: "The short version" },
    { id: "answer", label: "Your question" },
    { id: "map", label: "Market map" },
    { id: "competitors", label: "Who you're up against" },
    { id: "plan", label: "What to do" },
    ...(report.moreImportantThanGaps.length ? [{ id: "bigger", label: "Bigger than any feature" }] : []),
    { id: "compare", label: "Side by side" },
    ...(hasVoices ? [{ id: "voices", label: "What users say" }] : []),
    { id: "sources", label: "Sources" },
  ];

  return (
    <SourcesProvider index={index}>
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-10 md:pt-14">
        {report.meta.isSample && (
          <p className="no-print mb-8 rounded-lg border border-rule bg-card px-4 py-3 text-[0.95rem]">
            This is a sample. The business and its competitors are made up, to show what a report looks like.{" "}
            <Link href="/#start" className="link">
              Start your own report
            </Link>
          </p>
        )}

        <header className="max-w-[52rem]">
          <p className="text-ink-2">Competitor report for</p>
          <h1 className="mt-1 text-[2.6rem] md:text-[3.6rem]">{report.intake.name}</h1>
          <p className="mt-3 max-w-[62ch] text-ink-2">
            {report.intake.industry}, selling in {report.intake.region}. {STAGE_LABELS[report.intake.stage]}.
          </p>
          <p className="mt-1 max-w-[62ch] text-[0.95rem] text-ink-2">
            Made on {formatDate(report.meta.createdAt)}.
            {report.meta.searchesRun ? ` We ran ${report.meta.searchesRun} ${report.meta.searchProvider ?? ""} searches,` : " We"} read{" "}
            {ownPages} pages about {report.competitors.length} competitors, and checked every fact against its source.
          </p>
          <div className="mt-6">
            <ReportActions report={report} />
          </div>
        </header>

        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[12rem_minmax(0,1fr)]">
          <nav aria-label="Report sections" className="no-print hidden lg:block">
            <ul className="sticky top-6 space-y-1.5 border-l border-rule text-[0.93rem]">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="-ml-px block border-l-2 border-transparent py-0.5 pl-3 text-ink-2 hover:border-ink hover:text-ink">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0 space-y-16">
            <Section id="short" title="The short version">
              <ul className="space-y-4">
                {report.bottomLine.map((line, i) => (
                  <li key={line} className="max-w-[60ch] font-display text-[1.35rem] leading-snug md:text-[1.5rem]">
                    {i === 0 ? <span className="mark">{line}</span> : line}
                  </li>
                ))}
              </ul>
            </Section>

            <Section id="answer" title="Your question, answered">
              <p className="max-w-[62ch] italic text-ink-2">“{report.answerToBiggestQuestion.question}”</p>
              <p className="mt-3 max-w-[62ch] text-[1.15rem]">
                {report.answerToBiggestQuestion.answer}
                <Cite ids={report.answerToBiggestQuestion.sourceIds} />
              </p>
            </Section>

            <Section id="map" title="The market at a glance">
              <div className="rounded-[14px] border border-rule bg-card p-4 md:p-6">
                <MarketMap competitors={report.competitors} ownName={report.intake.name} ownPricing={report.intake.pricing} />
              </div>
            </Section>

            <Section id="competitors" title="Who you're up against" intro="Ranked by how close each one is to what you do.">
              <CompetitorList competitors={report.competitors} />
            </Section>

            <Section id="plan" title="What to do about it">
              <ActionPlan gaps={report.gaps} />
            </Section>

            {report.moreImportantThanGaps.length > 0 && (
              <Section id="bigger" title="Bigger than any feature" intro="Get these right first. They matter more than any single gap.">
                <div className="grid gap-4 md:grid-cols-2">
                  {report.moreImportantThanGaps.map((item) => (
                    <div key={item.topic + item.point} className="avoid-break rounded-[14px] border border-rule bg-card p-5">
                      <h3 className="text-[1.15rem]">{item.topic}</h3>
                      <p className="mt-2">
                        {item.point}
                        <Cite ids={item.sourceIds} />
                      </p>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            <Section id="compare" title="Side by side">
              <FeatureTable grid={report.featureGrid} competitors={report.competitors} ownName={report.intake.name} />
            </Section>

            {hasVoices && (
              <Section id="voices" title="What their users say" intro="Copied word for word from public reviews and forums.">
                <UserVoices competitors={report.competitors} />
              </Section>
            )}

            <Section id="sources" title="Sources" intro="Every numbered fact in this report comes from one of these pages. The highlighted words are exactly what the page says.">
              <SourceList />
              {report.excluded.length > 0 && (
                <div className="mt-10">
                  <h3 className="text-[1.15rem]">Left out of this report</h3>
                  <p className="text-[0.92rem] text-ink-2">These came up in the search but could not be confirmed, so we did not include them.</p>
                  <ul className="mt-3 space-y-1 text-[0.95rem]">
                    {report.excluded.map((e) => (
                      <li key={e.name}>
                        <span className="font-semibold">{e.name}</span>: {e.reason.charAt(0).toLowerCase() + e.reason.slice(1)}.
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Section>

            <Section id="answers" title="What you told us">
              <dl className="grid gap-x-10 gap-y-4 md:grid-cols-2">
                <Answer label="What it does" value={report.intake.whatItDoes} />
                <Answer label="The problem it solves" value={report.intake.problem} />
                <Answer label="Who it is for" value={report.intake.targetCustomer} />
                <Answer label="Your price" value={report.intake.pricing} />
                <Answer label="Main features" value={report.intake.mainFeatures.join(", ")} />
                <Answer label="Competitors you named" value={report.intake.knownCompetitors.join(", ") || "None"} />
              </dl>
            </Section>
          </div>
        </div>
      </div>
    </SourcesProvider>
  );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6">
      <h2 className="text-[1.75rem] md:text-[2rem]">{title}</h2>
      {intro && <p className="mt-1 max-w-[62ch] text-ink-2">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Answer({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[0.88rem] text-ink-2">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}
