"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function SiteHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const supabase = createClient();
    async function syncUser(user: { id: string; email?: string | null } | null) {
      setEmail(user?.email ?? null);
      if (!user) {
        setCredits(null);
        return;
      }
      const { data, error } = await supabase.from("profiles").select("credits").eq("id", user.id).maybeSingle();
      setCredits(error ? null : data?.credits ?? null);
    }
    void supabase.auth.getUser().then(({ data }) => syncUser(data.user));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncUser(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, [pathname]);

  async function signOut() {
    await createClient().auth.signOut();
  }

  return (
    <header className="no-print border-b border-rule bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-5">
        <Link href="/" className="font-display text-[1.35rem] font-bold tracking-tight">
          NichePeek
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5 whitespace-nowrap text-[0.95rem] sm:gap-1">
          <Link href="/reports" className="rounded-lg px-2 py-2 text-ink-2 hover:text-ink sm:px-3">
            My reports{credits !== null ? ` · ${credits} credits` : ""}
          </Link>
          <Link href="/reports/sample" className="hidden rounded-lg px-3 py-2 text-ink-2 hover:text-ink sm:inline-block">
            Sample report
          </Link>
          {email ? (
            <>
              <span className="hidden max-w-[180px] truncate px-2 py-2 text-sm text-ink-2 sm:inline-block" title={email}>{email}</span>
              <button type="button" onClick={signOut} className="rounded-lg px-2 py-2 text-ink-2 hover:text-ink sm:px-3">Sign out</button>
            </>
          ) : (
            <Link href="/login" className="rounded-lg px-2 py-2 text-ink-2 hover:text-ink sm:px-3">Sign in</Link>
          )}
          <Link href="/#start" className="btn btn-primary ml-1 !px-3.5 !py-2 sm:ml-2 sm:!px-4">
            Start a report
          </Link>
        </nav>
      </div>
    </header>
  );
}
