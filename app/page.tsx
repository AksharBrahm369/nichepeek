import Link from "next/link";
import { IntakeForm } from "@/components/intake/IntakeForm";
import { getSetupStatus } from "@/lib/config";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    title: "Find",
    text: "We search the market and shortlist the products your customers would compare you with, including the do-it-yourself option.",
  },
  {
    title: "Verify and tear down",
    text: "Each competitor is checked on its own website: what it does, who it is for, its features and its price. Every fact links to its source.",
  },
  {
    title: "Decide",
    text: "You get the gaps they miss, a clear call on each one (fix now, add next, leapfrog or ignore), and a direct answer to your biggest question.",
  },
];

export default function HomePage() {
  const status = getSetupStatus();
  const missing = [
    !status.searchReady && "TAVILY_API_KEY",
    !status.aiReady && (status.provider === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"),
  ].filter((item): item is string => Boolean(item));

  return (
    <>
      <section className="hero-glow">
        <div className="mx-auto max-w-4xl px-5 pb-16 pt-20 text-center md:pt-28">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-accent">Competitor analysis, made clear</p>
          <h1 className="mt-5 text-5xl font-extrabold tracking-tight md:text-7xl">NichePeek</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted md:text-xl">
            Find your competitors, spot their gaps, and know what to do next.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <a href="#analyze" className="rounded-xl bg-accent px-7 py-3.5 font-semibold text-accent-ink hover:opacity-90">
              Analyse my competitors
            </a>
            <Link
              href="/reports/sample"
              className="rounded-xl border border-line px-7 py-3.5 font-semibold text-ink hover:border-accent"
            >
              See a sample report
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5">
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="rounded-2xl border border-line bg-surface p-6">
              <span className="text-sm font-semibold tabular-nums text-accent">0{i + 1}</span>
              <h2 className="mt-2 text-lg font-semibold">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="analyze" className="mx-auto max-w-4xl scroll-mt-20 px-5 pt-20">
        <div className="mb-8">
          <h2 className="text-3xl font-bold tracking-tight">Tell us about your business</h2>
          <p className="mt-2 text-muted">
            13 short questions. Works for a launched business, a product in progress, or just an idea.
          </p>
        </div>
        <IntakeForm ready={missing.length === 0} missing={missing} />
      </section>
    </>
  );
}
