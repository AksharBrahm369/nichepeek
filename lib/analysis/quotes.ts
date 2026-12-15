/**
 * Quote checking: the strongest guard against made-up facts. The AI must copy the
 * exact words from a page for each fact, and we confirm those words are really there.
 */

export function normalizeForMatch(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’‛′`]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[^\p{L}\p{N}₹$€£¥%\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True when `quote` appears in `text`. Allows small differences in punctuation and
 * spacing, and a short gap the model may have smoothed over, but not a paraphrase.
 */
export function quoteAppears(quote: string | null | undefined, text: string): boolean {
  if (!quote) return false;
  const q = normalizeForMatch(quote);
  if (q.length < 3) return false;
  const t = normalizeForMatch(text);
  if (t.includes(q)) return true;

  const words = q.split(" ");
  if (words.length < 6) return false;

  // Long quotes: both ends must appear verbatim and 90% of the words must be present.
  const head = words.slice(0, 4).join(" ");
  const tail = words.slice(-4).join(" ");
  const start = t.indexOf(head);
  if (start === -1) return false;
  const end = t.indexOf(tail, start);
  if (end === -1 || end - start > q.length * 1.6) return false;

  const window = new Set(t.slice(start, end + tail.length).split(" "));
  const present = words.filter((w) => window.has(w)).length;
  return present / words.length >= 0.9;
}

/** True when the number (e.g. 499, 1499 or 12.5) appears in the quote. Handles "1,499" and "12.50". */
export function quoteContainsNumber(quote: string | null | undefined, value: number | null): boolean {
  if (!quote || value === null) return false;
  const numbers = (quote.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replace(/,/g, "")));
  return numbers.some((n) => Math.abs(n - value) < 0.001);
}

/** Compact form of a name for comparing it with page text: "Zoho Invoice" -> "zohoinvoice". */
export function compactName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** True when the page text or title mentions the product name. */
export function pageMentionsName(name: string, pageText: string, pageUrl: string): boolean {
  const compact = compactName(name.replace(/\b(app|hq|io|inc|llc|ltd|corp|co)\b/gi, ""));
  if (!compact) return false;
  const text = compactName(pageText.slice(0, 20_000));
  const host = compactName(new URL(pageUrl).hostname);
  if (text.includes(compact) || host.includes(compact)) return true;
  // Multi-word names: accept when the first distinctive word appears in the domain.
  const first = compactName(name.split(/\s+/)[0] ?? "");
  return first.length >= 4 && host.includes(first);
}
