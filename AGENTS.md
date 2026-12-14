<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Backend rules

- Database: Supabase Postgres. Every schema change is a migration in `supabase/migrations`. Never edit the database by hand.
- Row-level security is ON for every table. Users read only their own rows. Never use the service-role key in browser code.
- Server-only secrets: `SUPABASE_SERVICE_ROLE_KEY`, `SERPER_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`.
- Credits and payment status change only in server code, never from the browser.
- The analyze API route reserves a credit, creates a running report, streams analysis progress, and saves completion or failure status.
- Report reads use the signed-in user's RLS session; report and credit writes use the service-role key on the server.
- Keep the evidence rule and quote checks in `lib/analysis` exactly as they are.
- Add a test for every new server function. Run typecheck, tests and build before saying a task is done.
