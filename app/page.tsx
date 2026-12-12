import Link from "next/link";
import { IntakeForm } from "@/components/intake/IntakeForm";
import { MarketMap } from "@/components/report/MarketMap";
import { getSetupStatus } from "@/lib/config";
import { reportSchema } from "@/lib/schemas/report";
import sampleJson from "@/data/samples/sample-report.json";

export const dynamic = "force-dynamic";

const sample = reportSchema.parse(sampleJson);

const CONTENTS = [
  {
    title: "Who you're up against",
    text: "The products your customers compare you with, ranked by how close each one is to you. Including the free do-it-yourself option most people forget.",
  },
  {
    title: "What they offer and charge",
    text: "Their promise, their main features, and their real starting price, taken from their own pricing pages.",
  },
  {
    title: "What their users complain about",
    text: "Word-for-word complaints and praise from public reviews and forums. Complaints are where your openings are.",
  },
  {
    title: "What to do next",
    text: "Each opening sorted into do this now, do it better than them, do it later, or skip. With a first step you can take this week.",
  },
];

export default function HomePage() {
  const status = getSetupStatus();
  const missing = [
    !status.searchReady && "SERPER_API_KEY",
    !status.aiReady && (status.provider === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"),
  ].filter((item): item is string => Boolean(item));

  const payping = sample.competitors[0];

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h1 className="text-[2.7rem] leading-[1.02] md:text-[4rem]">See who you're up against, and what to do about it.</h1>
          <p className="mt-6 max-w-[34rem] text-[1.15rem] text-ink-2">
            Answer 13 questions about your business. NichePeek searches Google, opens each competitor's own website, reads
            their prices and reviews, and gives you a report in plain words. Every fact links to the page it came from.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href="#start" className="btn btn-primary !px-6 !py-3.5 text-[1.05rem]">
              Start my report
            </a>
            <Link href="/reports/sample" className="link font-semibold">
              Read a sample report
            </Link>
          </div>
        </div>

        <figure className="rounded-[14px] border border-rule bg-card p-4 shadow-[0_1px_0_var(--rule),0_18px_40px_-24px_rgba(23,32,51,0.35)] md:p-6">
          <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2 px-1">
            <span className="font-semibold">Market map for a payment reminder app</span>
            <span className="text-[0.88rem] text-ink-2">From the sample report</span>
          </figcaption>
          <MarketMap competitors={sample.competitors} ownName={sample.intake.name} ownPricing={sample.intake.pricing} compact />
          <p className="mt-3 border-t border-rule px-1 pt-3 font-display text-[1.1rem] leading-snug">
            <span className="mark">{sample.bottomLine[1]}</span>
          </p>
        </figure>
      </section>

      <section className="border-y border-rule bg-card">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <h2 className="text-[2rem]">Nothing is made up</h2>
            <p className="mt-3 max-w-[34rem] text-ink-2">
              For every fact, we keep the exact words from the page it came from, and check that those words are really there.
              If we can't prove it, the report says "not stated" instead of guessing.
            </p>
          </div>
          <div className="rounded-[14px] border border-rule bg-paper p-5 md:p-6">
            <p className="text-[0.92rem] text-ink-2">In the report you see:</p>
            <p className="mt-1 text-[1.15rem]">
              <span className="font-semibold">{payping.name}</span> starts at ₹499 a month, with no free plan.
              <sup className="fn">2</sup>
            </p>
            <p className="mt-5 text-[0.92rem] text-ink-2">And under sources:</p>
            <div className="mt-1 grid grid-cols-[1.6rem_minmax(0,1fr)]">
              <span className="font-semibold text-cobalt">2</span>
              <div>
                <p className="font-semibold">PayPing pricing</p>
                <p className="text-[0.9rem] text-ink-2">Competitor's own website, checked 11 Dec 2026.</p>
                <p className="mt-1">
                  <span className="mark">“{payping.pricing.quote}”</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-[2rem]">What's in your report</h2>
        <dl className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
          {CONTENTS.map((item) => (
            <div key={item.title} className="border-t-2 border-ink pt-4">
              <dt className="font-display text-[1.3rem] font-bold">{item.title}</dt>
              <dd className="mt-2 max-w-[42ch] text-ink-2">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="start" className="mx-auto max-w-3xl scroll-mt-6 px-5">
        <h2 className="text-[2rem]">Start your report</h2>
        <p className="mt-2 max-w-[56ch] text-ink-2">
          It works for a business that's already running, a product you're building, or just an idea. It takes about two minutes to
          answer, and one to three minutes to make.
        </p>
        <div className="mt-8">
          <IntakeForm ready={missing.length === 0} missing={missing} />
        </div>
      </section>
    </>
  );
}
