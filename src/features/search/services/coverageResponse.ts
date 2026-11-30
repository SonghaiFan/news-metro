import { isRecord } from "@/lib/http/requestJson.ts";
import type { CoverageArticle, CoverageEvent, CoverageResult } from "@/features/search/types.ts";

function isCoverageArticle(value: unknown): value is CoverageArticle {
  return isRecord(value) && typeof value.id === "string"
    && typeof value.title === "string" && typeof value.timestamp === "string";
}

export function parseCoverageResult(value: unknown): CoverageResult {
  if (!isRecord(value) || typeof value.query !== "string"
    || !Array.isArray(value.articles) || !value.articles.every(isCoverageArticle)) {
    throw new Error("The server returned invalid coverage. Please try again.");
  }
  if (value.window !== undefined && (!isRecord(value.window)
    || typeof value.window.from !== "string" || typeof value.window.to !== "string")) {
    throw new Error("The server returned an invalid coverage period.");
  }
  const window = isRecord(value.window)
    ? { from: String(value.window.from), to: String(value.window.to) } : undefined;
  return { ...value, query: value.query, articles: value.articles, ...(window ? { window } : {}) };
}

export function parseCoverageEvent(line: string): CoverageEvent | null {
  const event: unknown = JSON.parse(line);
  if (!isRecord(event)) throw new Error("Invalid full-text search event.");
  if (event.type === "article" && isCoverageArticle(event.article)) {
    return { type: "article", article: event.article };
  }
  if (event.type === "complete") return { type: "complete", result: parseCoverageResult(event.result) };
  if (event.type === "error" && typeof event.error === "string") return { type: "error", error: event.error };
  if (["article", "error"].includes(String(event.type))) throw new Error("Invalid full-text search event.");
  return null;
}
