import type { Article } from "@/domain/articles.ts";

export const MAX_SAVED_EDITIONS = 24;

export interface SavedEdition {
  key: string;
  savedAt: number;
  query: string;
  windowDays: number;
  maxArticles: number;
  fullTextOnly: boolean;
  window: { from: string; to: string } | null;
  articles: Article[];
  presets: unknown[];
}

export type EditionSnapshot = Omit<SavedEdition, "key" | "savedAt">;

/** One shortcut per search: the same topic and options update it in place. */
export function savedEditionKey({ query, windowDays, maxArticles, fullTextOnly }: Pick<EditionSnapshot, "query" | "windowDays" | "maxArticles" | "fullTextOnly">): string {
  return JSON.stringify([query.trim().replace(/\s+/g, " ").toLowerCase(), windowDays, maxArticles, fullTextOnly]);
}

/** Keeps what rebuilds the edition; article bodies are re-read from their own cache. */
export function createSavedEdition(edition: EditionSnapshot, now = Date.now()): SavedEdition {
  return {
    ...edition,
    key: savedEditionKey(edition),
    savedAt: now,
    articles: edition.articles.map(article => {
      const { content_md: _markdown, text: _text, content_status: _status, content_error: _error, embeddingText: _embedding, editorialVector: _vector, ...kept } = article as Article & { editorialVector?: unknown };
      return kept;
    }),
  };
}

export function editionsToDrop(editions: SavedEdition[], limit = MAX_SAVED_EDITIONS): string[] {
  return [...editions].sort((first, second) => second.savedAt - first.savedAt).slice(limit).map(({ key }) => key);
}
