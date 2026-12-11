import { getAiConfig } from "@/lib/ai/config";
import { isSearchConfigured } from "@/lib/search/tavily";

/** Server-side check used by pages to tell the user what still needs setting up. */
export function getSetupStatus() {
  const ai = getAiConfig();
  return {
    searchReady: isSearchConfigured(),
    aiReady: Boolean(ai),
    provider: ai?.provider ?? null,
  };
}
