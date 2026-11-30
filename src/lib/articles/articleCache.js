const CACHE_KEY = "frank-news:articles:v21";
export const ARTICLE_CACHE_TTL_MS = 3 * 24 * 60 * 60 * 1000;

const MAX_SEARCHES = 6;
const MAX_ARTICLES = 160;
const MAX_SERIALIZED_CHARACTERS = 2_000_000;
const ARTICLE_FIELDS = [
  "title",
  "publisher",
  "timestamp",
  "rss_url",
  "resolved_url",
  "full_text_url",
  "text",
  "description",
  "author",
  "site",
  "published",
  "word_count",
  "content_md",
  "content_status",
  "content_error",
  "content_parser",
  "content_cache_version",
  "image_url",
  "image_width",
  "image_height",
  "embeddingText",
  "editorialVector",
];

let memoryStorage = null;
let memoryStore = null;

function emptyStore() {
  return { version: 1, searches: {}, articles: {} };
}

function browserStorage(storage) {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

function normalizeQuery(query) {
  return String(query ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function articleKey(article) {
  return String(article?.id ?? article?.rss_url ?? article?.resolved_url ?? article?.full_text_url ?? "");
}

function isFresh(entry, now) {
  return Number.isFinite(entry?.cachedAt) && now - entry.cachedAt < ARTICLE_CACHE_TTL_MS;
}

function prune(store, now) {
  const searches = Object.fromEntries(Object.entries(store.searches ?? {})
    .filter(([, entry]) => isFresh(entry, now))
    .sort(([, first], [, second]) => second.cachedAt - first.cachedAt)
    .slice(0, MAX_SEARCHES));
  const articles = Object.fromEntries(Object.entries(store.articles ?? {})
    .filter(([, entry]) => isFresh(entry, now))
    .sort(([, first], [, second]) => second.cachedAt - first.cachedAt)
    .slice(0, MAX_ARTICLES));
  return { version: 1, searches, articles };
}

function loadStore(storage, now) {
  const target = browserStorage(storage);
  if (!target) return emptyStore();
  if (memoryStorage === target && memoryStore) {
    const previousSize = Object.keys(memoryStore.searches).length + Object.keys(memoryStore.articles).length;
    memoryStore = prune(memoryStore, now);
    const nextSize = Object.keys(memoryStore.searches).length + Object.keys(memoryStore.articles).length;
    if (nextSize !== previousSize) persist(memoryStore, target);
    return memoryStore;
  }
  try {
    const parsed = JSON.parse(target.getItem(CACHE_KEY) ?? "null");
    memoryStorage = target;
    memoryStore = prune(parsed?.version === 1 ? parsed : emptyStore(), now);
    const parsedSize = Object.keys(parsed?.searches ?? {}).length + Object.keys(parsed?.articles ?? {}).length;
    const freshSize = Object.keys(memoryStore.searches).length + Object.keys(memoryStore.articles).length;
    if (freshSize !== parsedSize) persist(memoryStore, target);
    return memoryStore;
  } catch {
    memoryStorage = target;
    memoryStore = emptyStore();
    return memoryStore;
  }
}

function persist(store, storage) {
  const target = browserStorage(storage);
  memoryStorage = target;
  memoryStore = store;
  if (!target) return;
  try {
    let serialized = JSON.stringify(store);
    while (serialized.length > MAX_SERIALIZED_CHARACTERS) {
      const oldestArticle = Object.entries(store.articles)
        .sort(([, first], [, second]) => first.cachedAt - second.cachedAt)[0]?.[0];
      if (oldestArticle) delete store.articles[oldestArticle];
      else {
        const oldestSearch = Object.entries(store.searches)
          .sort(([, first], [, second]) => first.cachedAt - second.cachedAt)[0]?.[0];
        if (!oldestSearch) break;
        delete store.searches[oldestSearch];
      }
      serialized = JSON.stringify(store);
    }
    target.setItem(CACHE_KEY, serialized);
  } catch {
    // localStorage can be disabled or full; caching must never block reading.
  }
}

function cachedArticleFields(article) {
  return Object.fromEntries(ARTICLE_FIELDS
    .filter((field) => article?.[field] !== undefined)
    .map((field) => [field, article[field]]));
}

export function readCachedSearch(query, { storage, now = Date.now() } = {}) {
  const key = normalizeQuery(query);
  if (!key) return null;
  const store = loadStore(storage, now);
  const entry = store.searches[key];
  if (!isFresh(entry, now)) return null;
  return {
    ...entry.result,
    articles: (entry.result.articles ?? [])
      .map((article) => restoreCachedArticle(article, { storage, now }))
      .filter((article) => article.content_status !== "irrelevant"),
    local_cache_hit: true,
  };
}

export function writeCachedSearch(query, result, { storage, now = Date.now() } = {}) {
  const key = normalizeQuery(query);
  if (!key || !Array.isArray(result?.articles)) return;
  const store = loadStore(storage, now);
  store.searches[key] = { cachedAt: now, result };
  updateCachedArticles(store, result.articles, now);
  persist(prune(store, now), storage);
}

export function restoreCachedArticle(article, { storage, now = Date.now() } = {}) {
  const key = articleKey(article);
  if (!key) return article;
  const entry = loadStore(storage, now).articles[key];
  return isFresh(entry, now) ? { ...article, ...entry.article, id: article.id ?? entry.article.id } : article;
}

function updateCachedArticles(store, articles, now) {
  articles.forEach((article) => {
    const key = articleKey(article);
    const hasReusableContent = ["ok", "irrelevant"].includes(article?.content_status);
    const hasEmbedding = Array.isArray(article?.editorialVector) && article.editorialVector.length;
    if (!key || (!hasReusableContent && !hasEmbedding)) return;
    store.articles[key] = {
      cachedAt: now,
      article: { ...(store.articles[key]?.article ?? {}), ...cachedArticleFields(article) },
    };
  });
}

export function writeCachedArticles(articles, { storage, now = Date.now() } = {}) {
  if (!Array.isArray(articles) || !articles.length) return;
  const store = loadStore(storage, now);
  updateCachedArticles(store, articles, now);
  persist(prune(store, now), storage);
}

export function writeCachedArticle(article, options) {
  writeCachedArticles([article], options);
}

export function resetArticleCacheMemory() {
  memoryStorage = null;
  memoryStore = null;
}
