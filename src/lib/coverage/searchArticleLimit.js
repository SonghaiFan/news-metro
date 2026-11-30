export const SEARCH_ARTICLE_LIMIT_OPTIONS = Object.freeze([
  { count: 12, label: "12 articles" },
  { count: 24, label: "24 articles" },
  { count: 48, label: "48 articles" },
  { count: 80, label: "80 articles" },
]);

export const DEFAULT_SEARCH_ARTICLE_LIMIT = 24;

export function normalizeSearchArticleLimit(value) {
  const count = Number(value);
  return SEARCH_ARTICLE_LIMIT_OPTIONS.some((option) => option.count === count)
    ? count
    : DEFAULT_SEARCH_ARTICLE_LIMIT;
}
