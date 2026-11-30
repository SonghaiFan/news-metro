import type { Article } from "@/domain/articles.ts";
import type { HydrationEvent } from "./articleHydrator.ts";

const CONTENT_FIELDS = ["content_status", "content_md", "text", "content_error", "content_parser",
  "content_cache_version", "image_url", "image_width", "image_height"] as const;

export function updateHydratedArticle(
  current: Article | null,
  event: HydrationEvent,
  shouldUpdateStatus = true,
): Article | null {
  if (!current || current.id !== event.article.id) return current;
  if (event.kind === "status") return shouldUpdateStatus ? { ...current, content_status: event.status } : current;
  if (event.kind === "failed") return { ...current, content_status: "unavailable", content_error: event.message };
  if (event.article.content_status === "irrelevant") return null;
  if (event.kind === "cached" && !CONTENT_FIELDS.some(field => current[field] !== event.article[field])) return current;
  return event.article;
}

export function updateHydratedArticles(articles: Article[], event: HydrationEvent): Article[] {
  const updated = articles.map(article => updateHydratedArticle(article, event)).filter(article => article !== null);
  return updated.length === articles.length && updated.every((article, index) => article === articles[index])
    ? articles : updated;
}
