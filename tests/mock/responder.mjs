// Stand-in for Tavily, Gemini and competitor websites, used by tests and local end-to-end runs.
// `sites` maps a site key to its base URL (for example http://127.0.0.1:4011).

const page = (title, body) =>
  `<!doctype html><html><head><title>${title}</title><meta name="description" content="${title}"></head><body>${body}</body></html>`;

const filler =
  "<p>Trusted by thousands of small teams. Set up in minutes, cancel any time, and get help from real people when you need it. Works on desktop and mobile, with secure storage and daily backups.</p>";

function siteHtml(key, path, sites) {
  if (key === "payping") {
    if (path === "/pricing") return page("PayPing pricing", `<h1>Pricing</h1><p>Starter: ₹499 a month. No free plan.</p><p>Agency: ₹1,499 a month.</p>${filler}`);
    return page("PayPing – Get paid without the awkward follow-ups", `<h1>Get paid without the awkward follow-ups</h1><p>Automatic email reminders for unpaid invoices, built for small agencies.</p><ul><li>Email reminders</li><li>Reminder schedules</li><li>Client portal</li></ul><a href="${sites.payping}/pricing">Pricing</a>${filler}`);
  }
  if (key === "duedesk") {
    if (path === "/plans") return page("DueDesk plans", `<h1>Plans</h1><p>Free forever plan for up to 5 invoices. Pro from ₹199 a month.</p>${filler}`);
    return page("DueDesk – Invoices and reminders in one place", `<h1>Invoices and reminders in one place</h1><p>Invoicing for freelancers with payment links and basic email reminders.</p><a href="/plans">See plans</a>${filler}`);
  }
  if (key === "billbooks") {
    return page("BillBooks Accounting", `<h1>Accounting for small businesses</h1><p>GST invoicing, accounting and reports for small businesses.</p>${filler}`);
  }
  return null;
}

function json(body, status = 200) {
  return { status, headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

function geminiText(obj) {
  return json({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] });
}

function aiAnswer(system, prompt, sites) {
  if (system.includes("TASK: plan")) {
    return { queries: ["invoice reminder software freelancers", "payment reminder app India", "how freelancers chase late payments"] };
  }
  if (system.includes("TASK: candidates")) {
    return {
      competitors: [
        { name: "PayPing", websiteUrl: `${sites.payping}/`, type: "direct", resultRefs: ["R1"] },
        { name: "DueDesk", websiteUrl: sites.duedesk, type: "Direct", resultRefs: ["R2"] },
        { name: "BillBooks", websiteUrl: `${sites.billbooks}/features`, type: "incumbent", resultRefs: ["R4"] },
        { name: "G2 list", websiteUrl: "https://www.g2.com/categories/invoicing", type: "direct", resultRefs: ["R5"] },
        { name: "DeadTool", websiteUrl: sites.dead, type: "direct", resultRefs: ["R5"] },
        { name: "Manual follow-up", websiteUrl: null, type: "substitute", resultRefs: ["R3"] },
      ],
    };
  }
  if (system.includes("TASK: teardown")) {
    const name = prompt.match(/Competitor: (.+?) \(type/)?.[1] ?? "Unknown";
    const ids = [...prompt.matchAll(/=== Source (S\d+)/g)].map((m) => m[1]);
    const [first, second = first] = ids;
    return {
      description: `${name} helps businesses get paid.`,
      positioningLine: { value: `${name} headline`, sourceIds: [first] },
      targetAudience: { value: name === "BillBooks" ? "Small businesses" : "Freelancers", sourceIds: [first] },
      mainFeatures: { value: ["Email reminders", "Invoices"], sourceIds: [first, "S99"] },
      pricing:
        name === "BillBooks"
          ? { value: "₹999 a month", entryPriceMonthly: 999, currency: "INR", hasFreePlan: false, sourceIds: [] }
          : { value: `From ₹${name === "PayPing" ? 499 : 199} a month`, entryPriceMonthly: name === "PayPing" ? 499 : 199, currency: "INR", hasFreePlan: name === "DueDesk", sourceIds: [second] },
      similarity: { problem: 3, customer: name === "BillBooks" ? 1 : 3, features: 2, price: 1, distribution: "1" },
      strengths: [{ value: "Established product", sourceIds: [first] }],
      weaknesses: [
        { value: "No WhatsApp reminders listed", sourceIds: [first] },
        { value: "Invented claim", sourceIds: ["S77"] },
      ],
    };
  }
  if (system.includes("TASK: analysis")) {
    const ids = [...prompt.matchAll(/^(S\d+): /gm)].map((m) => m[1]);
    const competitorIds = [...prompt.matchAll(/"competitorId":"(C\d+)"/g)].map((m) => m[1]);
    const features = ["Email reminders", "WhatsApp reminders", "Free plan"];
    return {
      summary: "You face two direct rivals and a free substitute.",
      featureGrid: {
        features,
        rows: [
          { competitorId: "self", values: { "Email reminders": "strong", "WhatsApp reminders": "strong", "Free plan": "strong" } },
          ...competitorIds.map((id) => ({ competitorId: id, values: { "Email reminders": "Strong", "WhatsApp reminders": "missing" } })),
        ],
      },
      gaps: [
        { title: "Better onboarding", description: "Unclear.", evidenceSourceIds: ["S88"], checks: { demand: "pass", competitorFailure: "pass", revenueLink: "pass", buildEffortAndFit: "pass", copyRisk: "low" }, priority: { pain: 4, rivalsWeakness: 4, hardToCopy: 4, fit: 4 }, call: "fix_now", reason: "No evidence, should be dropped." },
        { title: "No WhatsApp reminders", description: "Rivals only send email.", evidenceSourceIds: ids.slice(0, 2), checks: { demand: "pass", competitorFailure: "pass", revenueLink: "pass", buildEffortAndFit: "pass", copyRisk: "Medium" }, priority: { pain: 5, rivalsWeakness: 5, hardToCopy: 3, fit: 9 }, call: "fix now", reason: "Clearest difference." },
        { title: "Invoice creation", description: "DueDesk already does this.", evidenceSourceIds: [ids[2]], checks: { demand: "pass", competitorFailure: "fail", revenueLink: "pass", buildEffortAndFit: "partial", copyRisk: "high" }, priority: { pain: 3, rivalsWeakness: 1, hardToCopy: 1, fit: 3 }, call: "ignore", reason: "Rivals already do it well." },
      ],
      moreImportantThanGaps: [{ topic: "pricing", point: "Keep the free plan.", sourceIds: [ids[0]] }],
      answerToBiggestQuestion: { answer: "Your price is in range. Build WhatsApp reminders next.", sourceIds: [ids[0], "S404"] },
    };
  }
  return { error: "unknown task" };
}

export function respond(urlString, init = {}, sites) {
  const url = new URL(urlString);
  const body = init.body ? JSON.parse(init.body) : {};

  if (url.pathname === "/search") {
    return json({
      results: [
        { title: "PayPing – invoice reminders", url: "https://example.org/payping-review", content: "PayPing sends reminders." },
        { title: "DueDesk for freelancers", url: "https://example.org/duedesk", content: "DueDesk invoicing." },
        { title: "Freelancers chase payments on WhatsApp", url: "https://forum.example.org/late-payments", content: "Most of us track invoices in a spreadsheet and message clients on WhatsApp." },
        { title: "BillBooks accounting", url: "https://example.org/billbooks", content: "BillBooks accounting suite." },
        { title: "Top 10 invoicing tools", url: `https://example.org/top10-${encodeURIComponent(body.query ?? "")}`, content: "G2 list and DeadTool." },
      ],
    });
  }
  if (url.pathname === "/extract") return json({ results: [], failed_results: body.urls ?? [] });
  if (url.pathname.includes(":generateContent")) {
    const system = body.systemInstruction?.parts?.[0]?.text ?? "";
    const prompt = body.contents?.[0]?.parts?.[0]?.text ?? "";
    return geminiText(aiAnswer(system, prompt, sites));
  }

  const key = Object.entries(sites).find(([, base]) => new URL(base).host === url.host)?.[0];
  if (!key || key === "dead") return null; // Behaves like an unreachable host.
  if (url.pathname === "/robots.txt") {
    return { status: 200, headers: { "content-type": "text/plain" }, body: "User-agent: *\nDisallow: /private\n" };
  }
  const html = siteHtml(key, url.pathname.replace(/\/$/, "") || "/", sites);
  return html
    ? { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, body: html }
    : { status: 404, headers: { "content-type": "text/plain" }, body: "Not found" };
}
