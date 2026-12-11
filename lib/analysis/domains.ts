/** Sites that list or review products. They can name competitors but are never competitors. */
export const NOT_COMPETITOR_DOMAINS = [
  "g2.com", "capterra.com", "capterra.in", "getapp.com", "softwareadvice.com", "trustradius.com",
  "trustpilot.com", "producthunt.com", "alternativeto.net", "saasworthy.com", "sourceforge.net",
  "slashdot.org", "reddit.com", "quora.com", "medium.com", "youtube.com", "linkedin.com",
  "facebook.com", "instagram.com", "x.com", "twitter.com", "wikipedia.org", "forbes.com",
  "techradar.com", "zapier.com", "play.google.com", "apps.apple.com", "github.com", "justdial.com",
  "indiamart.com", "mouthshut.com", "crunchbase.com", "tracxn.com", "glassdoor.com", "amazon.com",
  "amazon.in", "flipkart.com", "pcmag.com", "techcrunch.com", "economictimes.indiatimes.com",
];

/** Sites where real users talk about products. Their Google snippets are used as customer voice. */
export const REVIEW_DOMAINS: Record<string, "review_site" | "community"> = {
  "g2.com": "review_site",
  "capterra.com": "review_site",
  "capterra.in": "review_site",
  "getapp.com": "review_site",
  "softwareadvice.com": "review_site",
  "trustradius.com": "review_site",
  "trustpilot.com": "review_site",
  "producthunt.com": "review_site",
  "play.google.com": "review_site",
  "apps.apple.com": "review_site",
  "mouthshut.com": "review_site",
  "justdial.com": "review_site",
  "reddit.com": "community",
  "quora.com": "community",
};

export function baseDomain(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
}

export function matchesDomain(url: string, domains: string[]): string | null {
  const host = baseDomain(url);
  return domains.find((d) => host === d || host.endsWith(`.${d}`)) ?? null;
}
