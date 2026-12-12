export interface SearchResult {
  title: string;
  url: string;
  content: string;
}

export interface SearchOptions {
  /** Two-letter country code, e.g. "in", to get the results people in that country see. */
  country?: string;
  num?: number;
}

export interface GoogleExtras {
  /** The official website Google shows in its knowledge panel, when there is one. */
  knowledgeWebsite: string | null;
}
