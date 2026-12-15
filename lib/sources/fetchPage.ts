import { createHash } from "node:crypto";
import { tavilyExtract as extractPage } from "@/lib/search/tavily";
import { createAnalysisRequestSignal } from "@/lib/ai/deadline";
import { extractTitle, findFeaturesLink, findPricingLink, htmlToText } from "./html";
import { isAllowedByRobots } from "./robots";

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const PAGE_TIMEOUT_MS = 12_000;
const MIN_USEFUL_TEXT = 200;
const MAX_TEXT = 9_000;

export interface FetchedPage {
  url: string;
  title: string;
  text: string;
  contentHash: string;
  pricingUrl: string | null;
  featuresUrl: string | null;
}

export type FetchOutcome =
  | { ok: true; page: FetchedPage }
  | { ok: false; reason: string };

/**
 * Reads one page for evidence. Respects robots.txt, falls back to the search
 * provider's extractor when the raw HTML has too little text, and hashes the
 * text so the evidence can be traced later.
 */
export async function fetchPage(url: string): Promise<FetchOutcome> {
  let target: URL;
  try {
    target = new URL(url);
    if (!/^https?:$/.test(target.protocol)) return { ok: false, reason: "Not a web link" };
  } catch {
    return { ok: false, reason: "Invalid link" };
  }

  if (!(await isAllowedByRobots(target.toString(), USER_AGENT))) {
    return { ok: false, reason: "The site's robots.txt does not allow reading this page" };
  }

  let html = "";
  let finalUrl = target.toString();
  for (let attempt = 0; attempt < 2; attempt++) try {
    const response = await fetch(finalUrl, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9" },
      redirect: "follow",
      signal: createAnalysisRequestSignal(PAGE_TIMEOUT_MS),
    });
    if (response.ok && (response.headers.get("content-type") ?? "").includes("html")) {
      html = await response.text();
      finalUrl = response.url || finalUrl;
      break;
    } else if (![403, 429, 503].includes(response.status)) break;
  } catch {
    if (attempt === 1) break;
  }

  let text = html ? htmlToText(html) : "";
  if (text.length < MIN_USEFUL_TEXT) {
    text = (await extractPage(finalUrl)) ?? text;
  }
  if (text.length < MIN_USEFUL_TEXT) {
    return { ok: false, reason: "The website could not be read" };
  }

  text = text.slice(0, MAX_TEXT);
  return {
    ok: true,
    page: {
      url: finalUrl,
      title: (html && extractTitle(html)) || new URL(finalUrl).hostname,
      text,
      contentHash: createHash("sha256").update(text).digest("hex").slice(0, 16),
      pricingUrl: html ? findPricingLink(html, finalUrl) : null,
      featuresUrl: html ? findFeaturesLink(html, finalUrl) : null,
    },
  };
}
