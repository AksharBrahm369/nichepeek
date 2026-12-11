const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&ndash;": "–",
  "&mdash;": "—",
  "&hellip;": "…",
  "&rupee;": "₹",
};

export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&[a-z]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? entity);
}

export function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeEntities(match[1]).replace(/\s+/g, " ").trim() : "";
}

function extractMetaDescription(html: string): string {
  const match =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ??
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  return match ? decodeEntities(match[1]).trim() : "";
}

/** Turns an HTML page into readable plain text, keeping block breaks. */
export function htmlToText(html: string): string {
  const description = extractMetaDescription(html);
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|title)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|section|li|h[1-6]|tr|br|header|footer|article|ul|ol)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const text = decodeEntities(body)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 1)
    .join("\n");

  return description ? `${description}\n${text}` : text;
}

/** Finds a same-site link whose address or label matches `pattern`. */
export function findLink(html: string, pageUrl: string, pattern: RegExp): string | null {
  const base = new URL(pageUrl);
  const sameSite = (host: string) => host.replace(/^www\./, "") === base.hostname.replace(/^www\./, "");
  const anchors = html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi);

  for (const [, href, inner] of anchors) {
    const label = inner.replace(/<[^>]+>/g, " ").trim();
    if (!pattern.test(href) && !pattern.test(label)) continue;
    try {
      const url = new URL(href, base);
      if (!/^https?:$/.test(url.protocol) || !sameSite(url.hostname)) continue;
      if (url.pathname === base.pathname) continue;
      url.hash = "";
      return url.toString();
    } catch {
      continue;
    }
  }
  return null;
}

export const findPricingLink = (html: string, pageUrl: string) =>
  findLink(html, pageUrl, /\b(pricing|plans?|prices?)\b/i);

export const findFeaturesLink = (html: string, pageUrl: string) =>
  findLink(html, pageUrl, /\b(features?|product|how it works|solutions?)\b/i);
