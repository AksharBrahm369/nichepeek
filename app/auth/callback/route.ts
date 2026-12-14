import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const oauthError = url.searchParams.get("error_description") || url.searchParams.get("error");
  const requestedNext = url.searchParams.get("next");
  const next = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";
  if (oauthError) {
    const loginUrl = new URL("/login", url.origin);
    loginUrl.searchParams.set("error", `Google sign-in failed: ${oauthError}`);
    return NextResponse.redirect(loginUrl);
  }
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const loginUrl = new URL("/login", url.origin);
      loginUrl.searchParams.set("error", "Could not complete Google sign-in. Please try again.");
      return NextResponse.redirect(loginUrl);
    }
  } else {
    const loginUrl = new URL("/login", url.origin);
    loginUrl.searchParams.set("error", "The sign-in callback was incomplete. Please try again.");
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
