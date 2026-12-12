import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="no-print border-b border-rule bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-5">
        <Link href="/" className="font-display text-[1.35rem] font-bold tracking-tight">
          NichePeek
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5 whitespace-nowrap text-[0.95rem] sm:gap-1">
          <Link href="/reports" className="rounded-lg px-2 py-2 text-ink-2 hover:text-ink sm:px-3">
            My reports
          </Link>
          <Link href="/reports/sample" className="hidden rounded-lg px-3 py-2 text-ink-2 hover:text-ink sm:inline-block">
            Sample report
          </Link>
          <Link href="/login" className="rounded-lg px-2 py-2 text-ink-2 hover:text-ink sm:px-3">
            Sign in
          </Link>
          <Link href="/#start" className="btn btn-primary ml-1 !px-3.5 !py-2 sm:ml-2 sm:!px-4">
            Start a report
          </Link>
        </nav>
      </div>
    </header>
  );
}
