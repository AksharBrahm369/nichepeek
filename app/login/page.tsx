"use client";

import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  return <Suspense fallback={<p className="mx-auto max-w-md px-5 pt-16 text-ink-2">Loading sign-in</p>}><LoginForm /></Suspense>;
}

function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next")?.startsWith("/") ? searchParams.get("next")! : "/";
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const callbackError = searchParams.get("error");

  async function magicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(null); setMessage(null);
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setBusy(false);
    if (signInError) setError(signInError.message);
    else setMessage("Verification link sent. Open the email and click the link to finish signing in.");
  }

  async function googleSignIn() {
    setBusy(true); setError(null);
    const supabase = createClient();
    const { data, error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (signInError) { setBusy(false); setError(signInError.message); }
    else if (data.url) window.location.assign(data.url);
  }

  return (
    <div className="mx-auto max-w-md px-5 pt-16">
      <div className="rounded-[14px] border border-rule bg-card p-7 md:p-9">
        <h1 className="text-[2.6rem]">Welcome back</h1>
        <p className="mt-2 text-ink-2">Sign in to keep your reports in one place.</p>
        <button type="button" onClick={googleSignIn} disabled={busy} className="btn btn-quiet mt-7 w-full">
          Continue with Google
        </button>
        <div className="my-6 flex items-center gap-3 text-sm text-ink-2"><span className="h-px flex-1 bg-rule" />or<span className="h-px flex-1 bg-rule" /></div>
        <form onSubmit={magicLink} className="space-y-4">
          <label htmlFor="email" className="block font-semibold">Email address</label>
          <input id="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="field" autoComplete="email" />
          <button type="submit" disabled={busy} className="btn btn-primary w-full">Email me a sign-in link</button>
        </form>
        {message && <p role="status" className="mt-5 text-good">{message}</p>}
        {(error || callbackError) && <p role="alert" className="mt-5 text-risk">{error || callbackError}</p>}
      </div>
    </div>
  );
}
