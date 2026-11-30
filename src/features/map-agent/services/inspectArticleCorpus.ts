import type { Article } from "@/domain/articles.ts";
import type {
  ArticleCorpusInspection,
  CorpusArticleEntry,
} from "@/features/map-agent/types.ts";

function hasReadableText(article: Article): boolean {
  const articleText = String(article.content_md || article.text || "").trim();
  return article.content_status === "ok" && Boolean(articleText);
}

function publicationTime(article: Article): number {
  const timestamp = Date.parse(article.timestamp);
  return Number.isFinite(timestamp) ? timestamp : Number.POSITIVE_INFINITY;
}

function toCatalogEntry(article: Article): CorpusArticleEntry {
  return {
    id: article.id,
    title: article.title,
    publisher: article.publisher?.trim() || null,
    publishedAt: article.timestamp,
    hasFullText: hasReadableText(article),
  };
}

function dateRange(articles: readonly Article[]): ArticleCorpusInspection["dateRange"] {
  const timestamps = articles
    .map(({ timestamp }) => ({ timestamp, time: Date.parse(timestamp) }))
    .filter(({ time }) => Number.isFinite(time))
    .sort((left, right) => left.time - right.time);

  if (!timestamps.length) return null;
  return {
    start: timestamps[0].timestamp,
    end: timestamps[timestamps.length - 1].timestamp,
  };
}

/** Builds a lightweight index without exposing full article bodies. */
export function inspectArticleCorpus(
  articles: readonly Article[],
): ArticleCorpusInspection {
  const chronologicallySortedArticles = [...articles].sort(
    (left, right) => publicationTime(left) - publicationTime(right),
  );

  return {
    articleCount: articles.length,
    readableArticleCount: articles.filter(hasReadableText).length,
    dateRange: dateRange(articles),
    catalogOrder: "chronological",
    articles: chronologicallySortedArticles.map(toCatalogEntry),
  };
}
