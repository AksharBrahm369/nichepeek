import { createAnalysisRequestSignal } from "@/lib/ai/deadline";

const robotsCache = new Map<string, string[]>();

/** Returns the Disallow paths that apply to all user agents ("*"). */
export function parseRobots(text: string): string[] {
  const disallowed: string[] = [];
  let appliesToUs = false;
  let lastWasAgent = false;

  for (const rawLine of text.split("\n")) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;
    const [field, ...rest] = line.split(":");
    const key = field.trim().toLowerCase();
    const value = rest.join(":").trim();

    if (key === "user-agent") {
      // Consecutive user-agent lines form one group.
      appliesToUs = (lastWasAgent && appliesToUs) || value === "*";
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (appliesToUs && key === "disallow" && value) disallowed.push(value);
  }
  return disallowed;
}

export async function isAllowedByRobots(url: string, userAgent: string): Promise<boolean> {
  const { origin, pathname } = new URL(url);
  let rules = robotsCache.get(origin);

  if (!rules) {
    try {
      const response = await fetch(`${origin}/robots.txt`, {
        headers: { "User-Agent": userAgent },
        signal: createAnalysisRequestSignal(8_000),
      });
      rules = response.ok ? parseRobots(await response.text()) : [];
    } catch {
      rules = [];
    }
    robotsCache.set(origin, rules);
  }

  return !rules.some((rule) => rule === "/" || pathname.startsWith(rule));
}
