# NichePeek

Competitor analysis, made clear. A business owner answers 13 questions about their business, brand or idea. NichePeek then:

1. Plans and runs web searches to find who they compete with.
2. Shortlists real competitors (never review sites or "top 10" lists).
3. Checks each competitor on its own website, including its pricing page, and respects robots.txt.
4. Tears down each competitor: what it does, who it is for, features, pricing, strengths, weaknesses and a similarity score out of 10.
5. Finds the gaps competitors miss and gives each one a call: fix now, leapfrog, add next or ignore.
6. Answers the owner's biggest question directly.
7. Removes any claim that has no source. Every fact in the report links to a page and the date it was checked.

Reports can be saved as PDF, downloaded as JSON, and are kept in the browser under "My reports".

## What you need

- Node.js 20 or newer
- A **Tavily** API key for web search: https://tavily.com
- An AI key, one of:
  - **Gemini** (default, has a free tier): https://aistudio.google.com
  - **Anthropic Claude**: https://console.anthropic.com

## Run it

```bash
npm install
cp .env.example .env.local     # then open .env.local and paste your keys
npm run dev
```

Open http://localhost:3000. Click **Fill with an example** and then **Analyse my competitors** to try it.

To use Claude instead of Gemini, set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in `.env.local`.

If you change `.env.local`, stop the server (Ctrl + C) and start it again.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import it in Vercel.
3. Add the same environment variables from `.env.local` under Project Settings → Environment Variables.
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

`tests/mock/server.mjs` runs local stand-ins for the search API, the AI API and four competitor websites. It is how the full flow was tested end to end:

```bash
node tests/mock/server.mjs
TAVILY_API_KEY=test GEMINI_API_KEY=test \
TAVILY_BASE_URL=http://127.0.0.1:4010 GEMINI_BASE_URL=http://127.0.0.1:4010 \
npm run dev
```

The reports it produces use placeholder data. Use real keys for real reports.

## How it is built

```
app/                       Pages and the /api/analyze route (streams progress line by line)
components/intake/         The 13-question form and the progress view
components/report/         Report sections: table, teardowns, feature grid, gaps, sources
lib/analysis/pipeline.ts   The analysis, step by step
lib/analysis/evidence.ts   The evidence rule: no source, no claim
lib/analysis/scoring.ts    Similarity score, gap priority, value clean-up
lib/ai/                    The only code that talks to the AI provider, plus one file per prompt
lib/search/                Tavily search and page extraction
lib/sources/               Page fetching, robots.txt, HTML to text, pricing-page discovery
lib/schemas/               Zod schemas for the form and the report
data/samples/              The sample report (fictional business and competitors)
tests/                     Unit tests, pipeline test and the stand-in services
```

The AI never does the arithmetic: similarity totals, bands and gap priority scores are calculated in code. Every AI answer is validated against a schema and retried once if it does not fit.

## Known limits

- Reports are stored in the browser only. Clearing browser data removes them; use "Download data" to keep a copy.
- Some websites block automated reading or show their text only through JavaScript. NichePeek then tries Tavily's page extractor, and if that also fails, the competitor is listed under "Not included" with the reason.
- There is no sign-in or rate limiting yet. Add both before opening it to the public, since every analysis uses paid API credits.
- The email field is collected but reports are not emailed yet.
