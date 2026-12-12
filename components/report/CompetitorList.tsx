"use client";

import { useState } from "react";
import type { Competitor, Point } from "@/lib/schemas/report";
import { formatMoney, hostOf, shortPrice, yesNo } from "./format";
import { BAND_COLORS, BAND_LABELS, SIMILARITY_PARTS, TYPE_LABELS } from "./labels";
import { Cite, NotStated } from "./Sources";

export function CompetitorList({ competitors }: { competitors: Competitor[] }) {
  return (
    <ol className="divide-y divide-rule overflow-hidden rounded-[14px] border border-rule bg-card">
      {competitors.map((c, i) => (
        <CompetitorRow key={c.id} competitor={c} rank={i + 1} />
      ))}
    </ol>
  );
}

function CompetitorRow({ competitor: c, rank }: { competitor: Competitor; rank: number }) {
  const [open, setOpen] = useState(false);
  const panelId = `competitor-${c.id}-details`;

  return (
    <li id={`competitor-${c.id}`} className="scroll-mt-6">
      <div className="avoid-break grid gap-x-6 gap-y-3 px-5 py-5 md:grid-cols-[2.2rem_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] md:px-6">
        <span className="font-display text-2xl font-bold text-ink-2 tabular-nums">{rank}</span>

        <div>
          <h3 className="text-[1.3rem]">{c.name}</h3>
          <p className="text-[0.93rem] text-ink-2">
            {TYPE_LABELS[c.type]}
            {c.websiteUrl && (
              <>
                {", "}
                <a href={c.websiteUrl} target="_blank" rel="noreferrer" className="link">
                  {hostOf(c.websiteUrl)}
                </a>
              </>
            )}
          </p>
          <p className="mt-2 max-w-[60ch]">{c.description}</p>
        </div>

        <div>
          <p className="text-[0.85rem] text-ink-2">How close to you</p>
          <Closeness competitor={c} />
        </div>

        <div>
          <p className="text-[0.85rem] text-ink-2">Starting price</p>
          <p className="font-semibold">
            {shortPrice(c.pricing)}
            <Cite ids={c.pricing.sourceIds} quote={c.pricing.quote} />
          </p>
          <p className="text-[0.9rem] text-ink-2">Free plan: {yesNo(c.pricing.hasFreePlan)}</p>
        </div>
      </div>

      <div className="no-print px-5 pb-4 md:pl-[4.7rem]">
        <button
          type="button"
          className="text-[0.95rem] font-semibold text-cobalt hover:underline"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? `Hide details on ${c.name}` : `Show everything we found on ${c.name}`}
        </button>
      </div>

      <div id={panelId} className={`${open ? "block" : "hidden"} print-show border-t border-dashed border-rule bg-paper/60 px-5 py-6 md:pl-[4.7rem] md:pr-6`}>
        <CompetitorDetails competitor={c} />
      </div>
    </li>
  );
}

function Closeness({ competitor: c }: { competitor: Competitor }) {
  const color = BAND_COLORS[c.similarity.band];
  return (
    <div>
      <p className="font-semibold" style={{ color }}>
        {BAND_LABELS[c.similarity.band]}
      </p>
      <div className="mt-1.5 flex gap-[3px]" aria-label={`${c.similarity.total} out of 10`}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-2 w-3 rounded-[2px]" style={{ background: i < c.similarity.total ? color : "var(--rule)" }} />
        ))}
      </div>
      <p className="mt-1 text-[0.85rem] text-ink-2 tabular-nums">{c.similarity.total} out of 10</p>
    </div>
  );
}

function CompetitorDetails({ competitor: c }: { competitor: Competitor }) {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-6">
        {c.closenessReason && (
          <Fact label="Why they rank here">
            <p>{c.closenessReason}</p>
          </Fact>
        )}

        <Fact label="What they promise">
          {c.headline.value ? (
            <p className="font-display text-[1.15rem] leading-snug">
              “{c.headline.value}”
              <Cite ids={c.headline.sourceIds} quote={c.headline.quote} />
            </p>
          ) : (
            <NotStated />
          )}
        </Fact>

        <Fact label="Who it is for">
          {c.targetAudience.value ? (
            <p>
              {c.targetAudience.value}
              <Cite ids={c.targetAudience.sourceIds} quote={c.targetAudience.quote} />
            </p>
          ) : (
            <NotStated />
          )}
        </Fact>

        <Fact label="Pricing">
          {c.pricing.summary ? (
            <p>
              {c.pricing.summary}
              <Cite ids={c.pricing.sourceIds} quote={c.pricing.quote} />
            </p>
          ) : (
            <NotStated>Prices are not shown on their website</NotStated>
          )}
          {c.pricing.entryPrice !== null && c.pricing.billingPeriod === "year" && (
            <p className="text-[0.9rem] text-ink-2">
              {formatMoney(c.pricing.entryPrice, c.pricing.currency)} a year, which is about{" "}
              {formatMoney(c.pricing.monthlyPrice ?? 0, c.pricing.currency)} a month.
            </p>
          )}
          {c.pricing.hasFreeTrial && <p className="text-[0.9rem] text-ink-2">Free trial available.</p>}
        </Fact>

        <Fact label="Main features">
          {c.features.length ? (
            <ul className="list-disc space-y-1 pl-5">
              {c.features.map((f) => (
                <li key={f.name}>
                  {f.name}
                  <Cite ids={f.sourceIds} quote={f.quote} />
                </li>
              ))}
            </ul>
          ) : (
            <NotStated />
          )}
        </Fact>
      </div>

      <div className="space-y-6">
        <PointList title="Where they are stronger than you" items={c.strengths} empty="Nothing stood out on their pages." />
        <PointList title="Where they fall short" items={c.weaknesses} empty="No clear weak spots on their pages." />

        {c.customerVoice.length > 0 && (
          <Fact label="What their users say">
            <ul className="space-y-3">
              {c.customerVoice.map((v) => (
                <li key={v.quote} className="border-l-[3px] pl-3" style={{ borderColor: v.sentiment === "complaint" ? "var(--risk)" : "var(--good)" }}>
                  <p>
                    “{v.quote}”
                    <Cite ids={[v.sourceId]} quote={v.quote} />
                  </p>
                  <p className="text-[0.85rem] text-ink-2">{v.sentiment === "complaint" ? "Complaint" : "Praise"}</p>
                </li>
              ))}
            </ul>
          </Fact>
        )}

        <Fact label="How the closeness score adds up">
          <dl className="space-y-1.5 text-[0.95rem]">
            {SIMILARITY_PARTS.map((part) => (
              <div key={part.key} className="flex justify-between gap-4 border-b border-dotted border-rule pb-1">
                <dt>{part.label}</dt>
                <dd className="tabular-nums text-ink-2">
                  {c.similarity[part.key]} of {part.max}
                </dd>
              </div>
            ))}
          </dl>
        </Fact>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-1.5 font-sans text-[0.9rem] font-semibold tracking-normal text-ink-2">{label}</h4>
      {children}
    </section>
  );
}

function PointList({ title, items, empty }: { title: string; items: Point[]; empty: string }) {
  return (
    <Fact label={title}>
      {items.length ? (
        <ul className="list-disc space-y-1.5 pl-5">
          {items.map((item) => (
            <li key={item.value}>
              {item.value}
              {item.kind === "not_found" && <span className="text-ink-2"> (not mentioned anywhere on their website)</span>}
              <Cite ids={item.sourceIds} quote={item.quote} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-2">{empty}</p>
      )}
    </Fact>
  );
}
