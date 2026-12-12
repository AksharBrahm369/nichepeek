import type { Pricing } from "@/lib/schemas/report";

export function formatMoney(amount: number, currency: string | null): string {
  try {
    if (!currency) return amount.toLocaleString("en-IN");
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("en-IN")} ${currency ?? ""}`.trim();
  }
}

/** The short price shown in lists: "₹499 a month", "Free", or "Price not public". */
export function shortPrice(p: Pricing): string {
  if (p.monthlyPrice !== null) {
    const base = `${formatMoney(p.monthlyPrice, p.currency)} a month`;
    return p.billingPeriod === "year" ? `${base} (billed yearly)` : base;
  }
  if (p.entryPrice !== null) {
    const suffix = p.billingPeriod === "one_time" ? " once" : p.billingPeriod === "usage" ? " per use" : "";
    return `${formatMoney(p.entryPrice, p.currency)}${suffix}`;
  }
  if (p.hasFreePlan) return "Free";
  return "Price not public";
}

export function yesNo(value: boolean | null): string {
  return value === null ? "Not stated" : value ? "Yes" : "No";
}

const SYMBOLS: Record<string, string> = { "₹": "INR", $: "USD", "€": "EUR", "£": "GBP", rs: "INR", inr: "INR", usd: "USD" };

/** Reads the first price out of the owner's own answer, e.g. "Free plan, paid from ₹299 a month". */
export function parseOwnPrice(text: string): { amount: number; currency: string } | null {
  const match = text.match(/(₹|\$|€|£|rs\.?|inr|usd)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(₹|rs\.?|inr|usd)/i);
  if (!match) return null;
  const symbol = (match[1] ?? match[4] ?? "").toLowerCase().replace(".", "");
  const amount = Number((match[2] ?? match[3] ?? "").replace(/,/g, ""));
  const currency = SYMBOLS[symbol] ?? SYMBOLS[symbol.toUpperCase()];
  return Number.isFinite(amount) && currency ? { amount, currency } : null;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
