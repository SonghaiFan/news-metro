import type { Article } from "@/domain/articles.ts";
import type { ArticleDetails } from "@/features/map-agent/types.ts";

function readableArticleText(article: Article): string {
  return String(article.content_md || article.text || "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/!\[[^\]]*]\([^)]*\)/g, "")
    .replace(/!\[[^\]]*]\[[^\]]*]/g, "")
    .replace(/^\s*\[[^\]]+]:\s+\S+.*$/gm, "")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)]\[[^\]]*]/g, "$1")
    .replace(/<\/?a\b[^>]*>/gi, "")
    .replace(/<https?:\/\/[^>]+>/gi, "")
    .replace(/(?:https?:\/\/|www\.)[^\s<>()\[\]]+/gi, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Reads one article from the already-loaded evidence corpus. */
export function getArticleDetails(
  articles: readonly Article[],
  articleId: string,
): ArticleDetails {
  const normalizedArticleId = articleId.trim();
  if (!normalizedArticleId) throw new Error("articleId is required.");

  const article = articles.find(({ id }) => id === normalizedArticleId);
  if (!article) {
    throw new Error(`Article ${normalizedArticleId} is not in the current evidence corpus.`);
  }

  const fullText = readableArticleText(article);
  if (article.content_status !== "ok" || !fullText) {
    throw new Error(`Full text for article ${normalizedArticleId} is unavailable.`);
  }

  return {
    id: article.id,
    title: article.title,
    publisher: article.publisher?.trim() || null,
    publishedAt: article.timestamp,
    fullText,
  };
}
