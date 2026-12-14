# NichePeek — Project Rules

NichePeek is a competitor-analysis product. A business owner describes their business, brand or idea, and NichePeek finds their competitors, tears down what each one does, finds the gaps they miss, and recommends which gaps to act on. Every factual claim in a report must link to a source and a date.

Read this file before every task. If a request conflicts with these rules, stop and ask.

---

## 1. Stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router), TypeScript in strict mode |
| Styling | Tailwind CSS 4. Theme colours in `app/globals.css`: `paper`, `card`, `ink`, `ink-2`, `rule`, `cobalt`, `cobalt-soft`, `mark` (highlighter), `risk`, `good`, `caution`. Fonts: Bricolage Grotesque (headings), Public Sans (text), self-hosted through @fontsource. |
| Forms | React Hook Form + Zod |
| Validation | Zod schemas for every input, API request and AI output |
| Web search | Google results through Serper (`lib/search/google.ts`), with Tavily as an optional second source and page reader (`lib/search/tavily.ts`). Google's own Custom Search JSON API is closed to new customers. |
| AI | Gemini or Anthropic, chosen by `AI_PROVIDER`, called only through `lib/ai/` |
| Report storage | Supabase Postgres with RLS; browser storage is only used to import older reports |
| Tests | Vitest, with stand-in services in `tests/mock/` |
| Hosting | Vercel |

Do not add a library that is not listed here without asking first. Explain why it is needed and what it replaces.

Supabase with row-level security stores accounts, credits and reports. Server routes use the service-role key for report writes; signed-in report reads use the user's RLS session.

---

## 2. Folder structure

```
app/                       Routes and pages only. No business logic.
  page.tsx                 Home page and intake form
  reports/                 Saved reports list and the report page
  api/analyze/route.ts     Validates the form, runs the pipeline, streams progress (NDJSON)
components/
  intake/                  Form, field definitions, progress view
  report/                  Report sections (table, teardown cards, grid, gap cards, sources)
  layout/                  Header
lib/
  ai/                      The only place that talks to the AI provider
  ai/prompts/              One file per prompt, with its output schema
  analysis/                Pipeline, scoring, evidence rule
  schemas/                 Zod schemas and inferred types (intake, report)
  search/                  Web search and page extraction
  sources/                 Page fetching, robots.txt, HTML to text
  utils/                   Small shared helpers
data/samples/              The sample report
tests/                     Unit tests, pipeline test, stand-in services
```

One responsibility per file. If a file passes 200 lines, split it.

---

## 3. Code style

- Use clear, plain names: `calculateSimilarity`, not `calcSim` or `processData`.
- Prefer small pure functions. Put logic in `lib/`, keep components focused on display.
- No `any`. Infer types from Zod schemas with `z.infer`.
- Comment why something is done, not what the code does.
- No dead code, no commented-out blocks, no unused imports.
- No placeholder text such as "Lorem ipsum" or "TODO: implement" in finished work.
- Handle loading, empty and error states in every screen that fetches data.
- Match the existing code's patterns before inventing new ones.

---

## 4. How to work on a task

- Make the smallest change that completes the task. Do not edit files the task does not need.
- Before writing code, state which files you will create or change.
- After writing code, explain each changed file in two or three sentences.
- If the task is unclear, or two approaches are reasonable, ask instead of guessing.
- Never delete or rewrite working code to "clean it up" unless asked.
- Run the type check, tests and build before saying a task is done. Report anything that failed.

---

## 5. The intake form

Every user gets the same form, in the same order and wording, whatever their plan. Do not create a shorter or longer version.

| Key | Question | Required |
|---|---|---|
| `name` | What is your business, brand or idea called? | Yes |
| `industry` | What field or industry is it in? | Yes |
| `whatItDoes` | What does it do? (the basic idea in 1 to 2 sentences) | Yes |
| `problem` | What problem does it solve? | Yes |
| `targetCustomer` | Who is your target customer? | Yes |
| `stage` | Which stage are you at? (`idea`, `building`, `launched`) | Yes |
| `region` | Which country or region do you sell in? | Yes |
| `pricing` | What is your price or planned price? | Yes |
| `mainFeatures` | What are your main features? (3 to 5) | Yes |
| `websiteUrl` | Do you have a website or app link? | No |
| `knownCompetitors` | Do you already know any competitors? | No |
| `biggestQuestion` | What is your biggest question or worry? | Yes |
| `email` | Where should we send the report? | Yes |

The Zod schema for this form lives in `lib/schemas/intake.ts` and is the single source of truth.

---

## 6. Domain rules

### Evidence

- Every fact about a competitor carries an exact quote from the page it came from. `lib/analysis/quotes.ts` checks the quote is really on that page; if not, the fact is dropped and the report says "Not stated". Never weaken this check.
- A price is kept only if the number itself is inside the verified quote.
- A competitor's website is confirmed (Google knowledge panel or a matching result, and the page must mention the product name) before anything is read from it.
- Customer voice comes only from review-site and forum results, quoted exactly.

- Every factual claim about a competitor (feature, price, audience, positioning) must reference at least one source by `sourceId`.
- A source records: URL, page title, source type, and the date it was checked.
- Prefer the competitor's own website. Review sites and articles are secondary.
- If a value cannot be verified, store `null` and show "Unknown". Never fill a gap with a guess.
- Never state a competitor's revenue, profit, user count or funding as fact unless a primary source states it, and cite that source.
- A report that contains a factual sentence without a source must fail validation.

### Competitor types

`direct`, `indirect`, `incumbent`, `open_source`, `substitute` (for example spreadsheets, WhatsApp or doing it manually).

### Similarity score (0 to 10)

| Part | Range |
|---|---|
| Problem match | 0–3 |
| Customer match | 0–3 |
| Feature overlap | 0–2 |
| Price band | 0–1 |
| Distribution channel | 0–1 |

Bands: 8–10 is a direct threat, 5–7 is a partial overlap, 0–4 is a low overlap. The total is always the sum of the parts; never store a total that does not match.

### Feature grid values

`strong`, `partial`, `weak`, `missing`, `unknown`.

### Gaps

A gap is something customers need that competitors do badly or not at all. Each gap is checked against five tests: demand, competitor failure, revenue link, build effort and fit, copy risk.

Each gap gets exactly one call:

| Call | Meaning |
|---|---|
| `fix_now` | High demand, rivals weak, fits the business. Act first. |
| `add_next` | Worth doing after the current priorities. |
| `leapfrog` | Do it in a way rivals cannot easily copy. |
| `ignore` | Not worth the effort, with the reason stated. |

Priority score = Pain × Rivals' weakness × Hard to copy × Fit, each rated 1 to 5.

Every report also includes a "More important than the gaps" section for issues such as distribution, pricing, trust, speed or the risk of a large incumbent.

Every report ends with a direct answer to the user's `biggestQuestion`.

---

## 7. AI rules

- All AI calls go through `lib/ai/`. No component or route calls the provider directly.
- The AI receives only verified data from the database or the sources layer. It writes summaries, gap reasoning and recommendations. It does not invent competitors, prices or features.
- Every AI response must be JSON and must pass a Zod schema before it is used. On failure, retry once, then return a clear error.
- Keep prompts in `lib/ai/prompts/`, one file per prompt, with the expected output schema next to it.
- Never trust AI arithmetic. Similarity totals, bands and priority scores are calculated in `lib/analysis/scoring.ts`.
- A competitor's facts may only cite that competitor's own pages. The pipeline filters any other source ID out.
- Log the model, prompt version, token count and duration for every call. Never log user secrets.

---

## 8. Data fetching rules

- All page fetching goes through `lib/sources/fetchPage`.
- Respect robots.txt and each site's terms. Cache fetched pages and rate-limit by domain.
- Store a hash of each fetched page so evidence can be traced later.
- Do not scrape sites that forbid it or require login. Use their official API or leave the data out.

---

## 9. Security

- API keys and secrets live in environment variables and are read only on the server.
- Never expose a secret to the browser, to logs or to an error message.
- Validate every request body with Zod before using it.
- When a database is added, enable row-level security on every table. A user can read only their own reports.
- Never send a user's form answers to any service other than the search and AI providers.
- Do not commit `.env` files.

---

## 10. UI rules

- Plain words for people with no business training: "Very close to you", "Do this now", "Price not public". No jargon, no raw scores without words.
- Facts are cited with numbered footnotes that link to the source list. The source list shows the exact words used, highlighted.
- Design: left-aligned, one highlighter accent for the most important findings, cobalt for actions. No gradients-as-decoration, no all-caps labels, no emoji.

- Readable first: large clear headings, generous spacing, one accent colour.
- Every competitor fact shows its source link and date next to it.
- Unknown values show "Unknown", never an empty cell or a guess.
- Reports must print cleanly to PDF.
- Meet WCAG 2.1 AA for contrast, labels and keyboard use.

---

## 11. Tests

- Unit-test every function in `lib/analysis/` (similarity, gap calls, priority, evidence rule).
- `tests/pipeline.test.ts` runs the whole analysis against `tests/mock/responder.mjs`. Keep it passing; extend the stand-in when the pipeline changes.
- Use the files in `data/samples/` as fixtures. The sample report must always pass `reportSchema` and the evidence rule.
- A bug fix comes with a test that fails before the fix and passes after it.
- Before saying a task is done, run `npm run typecheck`, `npm test` and `npm run build`.

---

## 12. Git

- Small commits with clear messages, for example `Add similarity score calculation`.
- One logical change per commit.
- Never commit secrets, build output or large generated files.

## Backend rules

- Database: Supabase Postgres. Every schema change is a migration in `supabase/migrations`. Never edit the database by hand.
- Row-level security is ON for every table. Users read only their own rows. Never use the service-role key in browser code.
- Server-only secrets: `SUPABASE_SERVICE_ROLE_KEY`, `SERPER_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`.
- Credits and payment status change only in server code, never from the browser.
- The analyze API route creates the report row and streams analysis progress while analysis runs.
- Reports and credits are written only from server code with the service-role key; browser storage is only for importing legacy reports.
- Keep the evidence rule and quote checks in `lib/analysis` exactly as they are.
- Add a test for every new server function. Run typecheck, tests and build before saying a task is done.
