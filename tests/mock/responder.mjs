// Stand-ins for Google (Serper), Tavily, Gemini and competitor websites, used by tests and local end-to-end runs.
// `sites` maps a site key to its base URL (for example http://127.0.0.1:4011).
// Some answers are deliberately wrong (made-up quotes, prices, sources) to prove the checks remove them.

const filler =
  "<p>Trusted by small teams across India. Set up in minutes, cancel any time, and get help from real people when you need it.</p><p>Works on desktop and mobile, with secure storage and daily backups.</p>";

const page = (title, description, body) =>
  `<!doctype html><html><head><title>${title}</title><meta name="description" content="${description}"></head><body>${body}${filler}</body></html>`;

function siteHtml(key, path, sites) {
  if (key === "payping") {
    if (path === "/pricing")
      return page("PayPing pricing", "Simple pricing for agencies.", `<h1>Pricing</h1><p>Starter: ₹499 a month. No free plan.</p><p>Agency: ₹1,499 a month for up to 10 users.</p>`);
    return page(
      "PayPing",
      "Get paid without the awkward follow-ups.",
      `<h1>Get paid without the awkward follow-ups</h1><p>Automatic email reminders for unpaid invoices, built for small agencies.</p><ul><li>Email reminders on a schedule</li><li>Client portal for every customer</li><li>Late fee automation</li></ul><a href="${sites.payping}/pricing">Pricing</a><a href="/features">Features</a>`,
    );
  }
  if (key === "duedesk") {
    if (path === "/plans")
      return page("DueDesk plans", "Plans for freelancers.", `<h1>Plans</h1><p>Free forever plan for up to 5 invoices.</p><p>Pro costs ₹199 a month with unlimited invoices.</p>`);
    return page(
      "DueDesk",
      "Invoices and reminders in one place.",
      `<h1>Invoices and reminders in one place</h1><p>DueDesk is invoicing for freelancers, with payment links and basic email reminders.</p><ul><li>GST-ready invoice creation</li><li>UPI payment links</li></ul><a href="/plans">See plans</a>`,
    );
  }
  if (key === "billbooks") {
    return page(
      "BillBooks Accounting",
      "Accounting for small businesses.",
      `<h1>Accounting for small businesses</h1><p>BillBooks gives you GST invoicing, accounting and reports for small businesses.</p><ul><li>GST invoicing</li><li>Expense tracking</li></ul>`,
    );
  }
  if (key === "fakeco") {
    return page("Holiday Homes", "Rent beautiful holiday homes.", `<h1>Holiday homes by the sea</h1><p>Book a villa for your next family trip.</p>`);
  }
  return null;
}

const json = (body, status = 200) => ({ status, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

function serper(q, sites) {
  const hit = (title, link, snippet) => ({ title, link, snippet });
  if (/official website/.test(q)) {
    if (q.startsWith("PayPing")) return { organic: [hit("PayPing", `${sites.payping}/`, "")], knowledgeGraph: { website: `${sites.payping}/` } };
    if (q.startsWith("BillBooks")) return { organic: [hit("BillBooks Accounting", `${sites.billbooks}/`, "Accounting")] };
    if (q.startsWith("FakeCo")) return { organic: [hit("FakeCo", `${sites.fakeco}/`, "FakeCo")] };
    return { organic: [hit("Some list", "https://www.g2.com/products/x", "list")] };
  }
  if (/site:/.test(q)) return { organic: [] };
  const reviewOf = q.match(/^"(.+)" reviews$/)?.[1];
  if (reviewOf) {
    return {
      organic: [
        hit(`${reviewOf} review on Reddit`, `https://www.reddit.com/r/freelance/comments/${encodeURIComponent(reviewOf)}`, `I used ${reviewOf} for a year. Reminders only go by email and half my clients never open them.`),
        hit(`${reviewOf} Reviews 2026 | G2`, `https://www.g2.com/products/${encodeURIComponent(reviewOf)}/reviews`, `${reviewOf} is easy to set up and the invoices look professional.`),
        hit(`${reviewOf} blog post`, "https://example.org/blog", `A blog about ${reviewOf}.`),
      ],
    };
  }
  return {
    organic: [
      hit("PayPing – invoice reminders", "https://example.org/payping-review", "PayPing sends reminders."),
      hit("DueDesk for freelancers", `${sites.duedesk}/`, "DueDesk invoicing for freelancers."),
      hit("Freelancers chase payments on WhatsApp", "https://www.reddit.com/r/IndianFreelancers/late", "Most of us track invoices in a spreadsheet and message clients on WhatsApp."),
      hit("BillBooks accounting", "https://example.org/billbooks", "BillBooks accounting suite."),
      hit(`Top 10 invoicing tools (${q})`, `https://example.org/top10-${encodeURIComponent(q)}`, "G2 list, DeadTool and FakeCo."),
    ],
  };
}

/** Splits a teardown prompt back into its numbered source blocks. */
function blocks(prompt) {
  const reviewsAt = prompt.indexOf("WHAT PEOPLE SAY");
  return [...prompt.matchAll(/=== (S\d+) \((.*?)\) ===\n([\s\S]*?)(?=\n\n===|\n\nWHAT PEOPLE|\n\nNo review|\n\nRecord facts)/g)].map((m) => ({
    id: m[1],
    url: m[2],
    lines: m[3].split("\n"),
    review: reviewsAt !== -1 && m.index > reviewsAt,
  }));
}

function aiAnswer(system, prompt, sites) {
  if (system.includes("TASK: plan")) {
    return { queries: ["invoice reminder app", "invoice software for freelancers", "best invoice app India"], countryCode: "IN" };
  }
  if (system.includes("TASK: candidates")) {
    return {
      competitors: [
        { name: "PayPing", websiteUrl: null, type: "direct", resultRefs: ["R1"], mentions: 4 },
        { name: "DueDesk", websiteUrl: sites.duedesk, type: "Direct", resultRefs: ["R2"], mentions: 3 },
        { name: "BillBooks", websiteUrl: "https://billbooks-wrong-guess.example", type: "incumbent", resultRefs: ["R4"], mentions: 2 },
        { name: "G2 list", websiteUrl: "https://www.g2.com/categories/invoicing", type: "direct", resultRefs: ["R5"], mentions: 1 },
        { name: "FakeCo", websiteUrl: null, type: "direct", resultRefs: ["R5"], mentions: 1 },
        { name: "DeadTool", websiteUrl: sites.dead, type: "direct", resultRefs: ["R5"], mentions: 1 },
        { name: "Manual follow-up", websiteUrl: null, type: "substitute", resultRefs: ["R3"], mentions: 2 },
      ],
    };
  }
  if (system.includes("TASK: teardown")) {
    const name = prompt.match(/Competitor: (.+?) \(type/)?.[1] ?? "Unknown";
    const all = blocks(prompt);
    const own = all.filter((b) => !b.review);
    const reviews = all.filter((b) => b.review);
    const home = own[0];
    const priceBlock = own.find((b) => b.lines.some((l) => /₹\d/.test(l))) ?? home;
    const priceLine = priceBlock.lines.find((l) => /₹\d/.test(l)) ?? null;
    const price = priceLine ? Number(priceLine.match(/₹([\d,]+)/)[1].replace(/,/g, "")) : null;
    const featureLines = home.lines.filter((l) => l.length < 45 && !/pricing|plans|features/i.test(l)).slice(2, 5);

    return {
      isRealProduct: true,
      description: `${name} helps people get paid.`,
      closenessReason: `${name} solves the same problem.`,
      headline: { value: home.lines[1], sourceId: home.id, quote: home.lines[1] },
      targetAudience: { value: "Small teams", sourceId: home.id, quote: "Trusted by small teams across India" },
      features: [
        ...featureLines.map((l) => ({ name: l, sourceId: home.id, quote: l })),
        { name: "AI chatbot", sourceId: home.id, quote: "Our award-winning AI chatbot" },
      ],
      pricing:
        name === "BillBooks"
          ? { summary: "From ₹999 a month", entryPrice: 999, currency: "INR", billingPeriod: "month", hasFreePlan: false, sourceId: home.id, quote: "Plans from ₹999 a month" }
          : { summary: priceLine, entryPrice: price, currency: "inr", billingPeriod: "Month", hasFreePlan: name === "Manual follow-up" ? true : /free/i.test(priceBlock.lines.join(" ")), sourceId: priceBlock.id, quote: priceLine },
      similarity: { problem: 3, customer: name === "BillBooks" ? 1 : 3, features: 2, price: 1, distribution: "1" },
      strengths: [
        { value: "Quick to set up", sourceId: home.id, quote: "Set up in minutes, cancel any time" },
        { value: "Huge user base", sourceId: home.id, quote: "Trusted by 10 million users" },
      ],
      weaknesses: [
        { value: "No WhatsApp reminders", kind: "not_found", sourceId: home.id, quote: null },
        { value: "Invented weakness", kind: "stated", sourceId: "S999", quote: "nothing" },
      ],
      customerVoice: [
        ...reviews.slice(0, 2).map((r) => ({ quote: r.lines[1].slice(0, 90), sentiment: /never|only/.test(r.lines[1]) ? "complaint" : "praise", sourceId: r.id })),
        ...(reviews[0] ? [{ quote: "This product changed my life completely", sentiment: "praise", sourceId: reviews[0].id }] : []),
      ],
    };
  }
  if (system.includes("TASK: analysis")) {
    const ids = [...prompt.matchAll(/^(S\d+): /gm)].map((m) => m[1]);
    const competitorIds = [...prompt.matchAll(/"competitorId":"(C\d+)"/g)].map((m) => m[1]);
    return {
      bottomLine: [
        "PayPing is your closest rival. It charges ₹499 a month and has no free plan.",
        "None of your rivals send reminders on WhatsApp. That is your biggest opening.",
        "This week, show WhatsApp reminders front and centre on your homepage.",
      ],
      featureGrid: {
        features: ["Email reminders", "WhatsApp reminders", "Free plan"],
        rows: [
          { competitorId: "self", values: { "Email reminders": "strong", "WhatsApp reminders": "strong", "free plan": "Strong" } },
          ...competitorIds.map((id) => ({ competitorId: id, values: { "Email reminders": "Strong", "WhatsApp reminders": "missing" } })),
        ],
      },
      gaps: [
        { title: "Better onboarding", description: "Unclear.", evidenceSourceIds: ["S88"], checks: { demand: "pass", competitorFailure: "pass", revenueLink: "pass", buildEffortAndFit: "pass", copyRisk: "low" }, priority: { pain: 4, rivalsWeakness: 4, hardToCopy: 4, fit: 4 }, call: "fix_now", reason: "No evidence, should be dropped.", firstStep: "x" },
        { title: "No WhatsApp reminders", description: "Rivals only send email, and users say clients ignore email.", evidenceSourceIds: ids.slice(0, 2), checks: { demand: "pass", competitorFailure: "pass", revenueLink: "pass", buildEffortAndFit: "pass", copyRisk: "Medium" }, priority: { pain: 5, rivalsWeakness: 5, hardToCopy: 3, fit: 9 }, call: "fix now", reason: "It is the clearest difference.", firstStep: "Add a WhatsApp reminder demo to your homepage." },
        { title: "Invoice creation", description: "DueDesk already does this well.", evidenceSourceIds: [ids[2]], checks: { demand: "pass", competitorFailure: "fail", revenueLink: "pass", buildEffortAndFit: "partial", copyRisk: "high" }, priority: { pain: 3, rivalsWeakness: 1, hardToCopy: 1, fit: 3 }, call: "ignore", reason: "Rivals already do it well.", firstStep: "Should be cleared" },
      ],
      moreImportantThanGaps: [{ topic: "Price", point: "Keep a free plan, because DueDesk has one.", sourceIds: [ids[0]] }],
      answerToBiggestQuestion: { answer: "No, your price is not too high. Build WhatsApp reminders next.", sourceIds: [ids[0], "S404"] },
    };
  }
  return { error: "unknown task" };
}

export function respond(urlString, init = {}, sites) {
  const url = new URL(urlString);
  const body = init.body ? JSON.parse(init.body) : {};

  if (url.pathname === "/search" && body.q) return json(serper(body.q, sites));
  if (url.pathname === "/search" && body.query) return json({ results: [] });
  if (url.pathname === "/extract") return json({ results: [], failed_results: body.urls ?? [] });
  if (url.pathname.includes(":generateContent")) {
    const system = body.systemInstruction?.parts?.[0]?.text ?? "";
    const prompt = body.contents?.[0]?.parts?.[0]?.text ?? "";
    return json({ candidates: [{ content: { parts: [{ text: JSON.stringify(aiAnswer(system, prompt, sites)) }] } }] });
  }

  const key = Object.entries(sites).find(([, base]) => new URL(base).host === url.host)?.[0];
  if (!key || key === "dead") return null; // Behaves like an unreachable host.
  if (url.pathname === "/robots.txt") return { status: 200, headers: { "content-type": "text/plain" }, body: "User-agent: *\nDisallow: /private\n" };
  const html = siteHtml(key, url.pathname.replace(/\/$/, "") || "/", sites);
  return html
    ? { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, body: html }
    : { status: 404, headers: { "content-type": "text/plain" }, body: "Not found" };
}
