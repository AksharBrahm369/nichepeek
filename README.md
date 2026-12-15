# NichePeek

See who you're up against, and what to do about it.

A business owner answers 13 questions. NichePeek then:

1. Works out what their customers would search for, and searches **Google** (through Serper).
2. Picks out the real competing products named in the results. List articles and review sites are never treated as competitors.
3. Confirms each competitor's **official website** through Google's knowledge panel or matching results, and checks the page really is that product.
4. Reads its homepage, **pricing page** and features page, respecting robots.txt.
5. Collects what real users say about it from **review sites and forums** in Google results.
6. Records every fact with the **exact words from the page**, then checks in code that those words are really there. Anything that can't be proven is shown as "Not stated". A price is kept only if the number is in the quote.
7. Finds the openings competitors miss, sorts them into *Do this now*, *Do it better than them*, *Do it later* and *Skip for now*, and gives a first step for this week.
8. Answers the owner's biggest question directly, in plain words.

The report has a market map (closeness against price), a ranked competitor list with full profiles, an action plan, a side-by-side comparison, user complaints and praise, and a numbered source list with the exact words used from each page. Signed-in users' reports are saved to Supabase; reports can also be printed to PDF or downloaded as data.

## What you need

- Node.js 20 or newer
- A **Serper** key for Google search: https://serper.dev (2,500 free searches, no card needed)
- An AI key, one of:
  - **Gemini** (default, has a free tier): https://aistudio.google.com
  - **Anthropic Claude**: https://console.anthropic.com
- Optional: a **Tavily** key (https://tavily.com). It adds a second search source and reads pages that block normal requests. Recommended for best coverage.
- A **Supabase** project URL, publishable key, and service-role key.

For a fresh setup, copy `.env.example` to `.env.local` and fill in the required
values. At least one search provider and one AI provider are required. Supabase
is required for sign-in, credits, and saved reports. Multiple AI keys can be
placed in `GEMINI_API_KEYS` or `ANTHROPIC_API_KEYS`, separated by commas; the
server rotates between them when handling requests.

A report uses roughly 20 to 35 searches.

## Run it

Run these commands from this `nichepeek` directory:

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

For background report processing, run the Inngest Dev Server in a second terminal
while Next.js is running:

```powershell
npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
```

Then open the Inngest dashboard shown by the CLI and confirm `run-report` is
registered. In production, set `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, and
configure the deployed `/api/inngest` URL in the Inngest dashboard.

Open `.env.local` and add your API keys and Supabase project values. Get the service-role key from your Supabase project's API settings; keep it server-only and do not prefix it with `NEXT_PUBLIC_`. Restart the dev server after changing the file.

Open http://localhost:3000, sign in, click **Fill in an example** on the form, step through, and press **Make my report**.

To use Claude instead of Gemini, set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in `.env.local`.

After changing `.env.local`, stop the server (Ctrl + C) and start it again.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import it in Vercel.
3. Add the same environment variables from `.env.local` under Project Settings → Environment Variables, including `SUPABASE_SERVICE_ROLE_KEY` as a server-only variable.
4. Deploy.

An analysis can take 1 to 3 minutes. The API route allows up to 300 seconds; check that your Vercel plan allows that duration.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm test` | Unit tests and a full pipeline test with stand-in services |
| `npm run typecheck` | TypeScript check |

## Testing without API keys

`tests/mock/server.mjs` runs local stand-ins for Google search, the AI API and several competitor websites. Some of its answers are deliberately wrong (invented quotes, prices and sources) to prove the checks remove them. It is how the full flow was tested end to end:

```bash
node tests/mock/server.mjs
SERPER_API_KEY=test GEMINI_API_KEY=test \
SERPER_BASE_URL=http://127.0.0.1:4010 GEMINI_BASE_URL=http://127.0.0.1:4010 \
npm run dev
```

The reports it produces use placeholder data. Use real keys for real reports.

## How it is built

```
app/                         Pages and the /api/analyze route (streams progress line by line)
components/intake/           The 13-question form (three steps) and the progress view
components/report/           Report sections: market map, competitor list, action plan, comparison, sources
lib/analysis/pipeline.ts     The analysis, step by step
lib/analysis/discover.ts     Search planning, Google searches, picking competitors
lib/analysis/research.ts     Official-site check, pricing and features pages, reviews
lib/analysis/teardown.ts     Facts with quotes, and the quote check
lib/analysis/quotes.ts       Quote matching, price-in-quote check, name check
lib/analysis/evidence.ts     Final evidence rule: no source, no claim; unused sources removed
lib/ai/                      The only code that talks to the AI provider, plus one file per prompt
lib/search/                  Google (Serper) and Tavily
lib/sources/                 Page fetching, robots.txt, HTML to text, link discovery
data/samples/                The sample report (fictional business and competitors)
tests/                       Unit tests, a full pipeline test, and the stand-in services
```

The AI never does arithmetic: closeness totals, priority levels and monthly prices are calculated in code.

## Known limits

- Form answers are stored in `reports.intake` as JSONB. Completed report data is stored in `reports.result` as JSONB; expand those cells in Supabase Table Editor to inspect their contents.
- Reports that fail analysis have `status = 'failed'`, a plain-language `error`, and no `result`. Their intake is still saved.
- Some websites block automated reading or only show text through JavaScript. With a Tavily key, NichePeek tries Tavily's page reader; otherwise, or if that fails, the competitor is listed under "Left out of this report" with the reason.
- Prices in different currencies are not converted. The market map plots the most common currency and puts the rest under "Price not public".
- Review quotes come from Google's short snippets of review pages, not the full review pages.
- Search results and AI-generated analysis can be incomplete when sources are unavailable or the model cannot return valid output. Unsupported facts are excluded rather than guessed.
- The email field is collected but reports are not emailed yet.


TO BE EDITED OR ADD MORE FEATURE

. here also we can give feature that if u don't know more about your brand , product, tool , idea so we can add one AI assistant that  will inderstand the basic lang of input and will put in form accordingly and the interpreted lang must be accurate which is typed by human.... but not now i am just letting u know that we can do this... later remind me this so we'll add this.. 
