import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line/70 bg-bg/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-sm font-black text-accent-ink">
            NP
          </span>
          NichePeek
        </Link>
        <nav className="flex items-center gap-1 whitespace-nowrap text-sm">
          <Link href="/reports" className="rounded-lg px-3 py-2 text-muted hover:bg-surface-2 hover:text-ink">
            My reports
          </Link>
          <Link href="/reports/sample" className="hidden rounded-lg px-3 py-2 text-muted sm:inline-block hover:bg-surface-2 hover:text-ink">
            Sample report
          </Link>
          <Link
            href="/#analyze"
            className="ml-1 rounded-lg bg-accent px-4 py-2 font-semibold text-accent-ink hover:opacity-90"
          >
            New analysis
          </Link>
        </nav>
      </div>
    </header>
  );
}
