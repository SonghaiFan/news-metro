import type { Article } from "@/domain/articles.ts";
import { isRecord, requestJson } from "@/lib/http/requestJson.ts";
import { restoreCachedArticle, writeCachedArticle } from "@/lib/articles/articleCache.js";

export function parseArticleContent(value: unknown, articleId: string): Article {
  if (!isRecord(value) || value.id !== articleId || typeof value.id !== "string"
    || typeof value.title !== "string" || typeof value.timestamp !== "string"
    || typeof value.content_status !== "string") {
    throw new Error("The server returned invalid article content.");
  }
  return { ...value, id: value.id, title: value.title, timestamp: value.timestamp, content_status: value.content_status };
}

export async function requestArticleContent(article: Article): Promise<Article> {
  return parseArticleContent(await requestJson("/api/articles/content", { article }), article.id);
}

export function readArticleCache(article: Article): Article {
  try { return restoreCachedArticle(article); } catch { return article; }
}

export function writeArticleCache(article: Article): void {
  try { writeCachedArticle(article); } catch { /* Persistence must not change successful content. */ }
}
