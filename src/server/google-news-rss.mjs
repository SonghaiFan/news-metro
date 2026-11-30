import { createHash } from "node:crypto";

const endpoint = "https://news.google.com/rss/search";
const REQUEST_GAP_MS = 1_200;
const CACHE_TTL_MS = 5 * 60 * 1_000;
const MAX_CACHE_ENTRIES = 32;
const rssCache = new Map();
const inFlightRequests = new Map();
let requestTail = Promise.resolve();
let nextRequestAt = 0;

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function cacheKey({ query, from, to, limit }) {
  return `${query}\u0000${from}\u0000${to}\u0000${limit}`;
}

function cloneArticles(articles) {
  return structuredClone(articles);
}

function cachedArticles(key) {
  const cached = rssCache.get(key);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    rssCache.delete(key);
    return null;
  }
  return cloneArticles(cached.articles);
}

function rememberArticles(key, articles) {
  rssCache.set(key, { articles: cloneArticles(articles), expiresAt: Date.now() + CACHE_TTL_MS });
  while (rssCache.size > MAX_CACHE_ENTRIES) rssCache.delete(rssCache.keys().next().value);
}

async function runAtGooglePace(task) {
  const previous = requestTail;
  let release;
  requestTail = new Promise((resolve) => { release = resolve; });
  await previous;
  const wait = Math.max(0, nextRequestAt - Date.now());
  if (wait) await pause(wait);
  nextRequestAt = Date.now() + REQUEST_GAP_MS;
  try {
    return await task();
  } finally {
    release();
  }
}

function addDays(date, days) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .trim();
}

function field(xml, name) {
  const match = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return match ? decodeXml(match[1]) : "";
}

function source(xml) {
  const match = xml.match(/<source(?:\s[^>]*)?>([\s\S]*?)<\/source>/i);
  return match ? decodeXml(match[1]) : "Google News";
}

function plainText(value) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function articleId(url) {
  return `google-news:${createHash("sha256").update(url).digest("hex").slice(0, 20)}`;
}

function normalizedTitle(title, publisher) {
  const suffix = ` - ${publisher}`;
  return title.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
}

export function parseGoogleNewsRss(xml, { from, to, limit }) {
  const start = Date.parse(`${from}T00:00:00.000Z`);
  const end = Date.parse(`${to}T23:59:59.999Z`);
  const seenUrls = new Set();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].flatMap(([, item]) => {
    const url = field(item, "link");
    const timestamp = Date.parse(field(item, "pubDate"));
    if (!url || !Number.isFinite(timestamp) || timestamp < start || timestamp > end || seenUrls.has(url)) return [];
    seenUrls.add(url);
    const publisher = source(item);
    const title = normalizedTitle(field(item, "title") || "Untitled article", publisher);
    return [{
      id: articleId(url),
      publisher,
      title,
      timestamp: new Date(timestamp).toISOString(),
      keywords: [],
      text: plainText(field(item, "description")),
      rss_url: url,
      img_url: null,
    }];
  }).slice(0, limit);
}

export async function fetchGoogleNewsRss({ query, from, to, limit = 20 }, fetchImpl = fetch) {
  const searchQuery = String(query ?? "").trim();
  if (!searchQuery) throw new Error("A news search query is required.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(to ?? "")) {
    throw new Error("Google News RSS requires YYYY-MM-DD dates.");
  }
  if (from > to) throw new Error("Google News RSS search start must not be after its end.");

  const cappedLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const parameters = { query: searchQuery, from, to, limit: cappedLimit };
  const runRequest = async () => {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({
      q: `${searchQuery} after:${from} before:${addDays(to, 1)}`,
      hl: "en-AU",
      gl: "AU",
      ceid: "AU:en",
    }).toString();
    const response = await fetchImpl(url, { headers: { Accept: "application/rss+xml, application/xml;q=0.9" } });
    const xml = await response.text();
    if (!response.ok) throw new Error(`Google News RSS request failed with status ${response.status}.`);
    return parseGoogleNewsRss(xml, parameters);
  };

  // Test callers bring their own fetch implementation. Production calls share
  // one low-frequency queue and short cache so repeated searches cannot burst
  // Google News RSS.
  if (fetchImpl !== fetch) return runRequest();
  const key = cacheKey(parameters);
  const cached = cachedArticles(key);
  if (cached) return cached;
  const existing = inFlightRequests.get(key);
  if (existing) return existing.then(cloneArticles);
  const pending = runAtGooglePace(runRequest)
    .then((articles) => {
      rememberArticles(key, articles);
      return articles;
    })
    .finally(() => { inFlightRequests.delete(key); });
  inFlightRequests.set(key, pending);
  return pending.then(cloneArticles);
}
