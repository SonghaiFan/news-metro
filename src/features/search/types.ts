import type { Article } from "@/domain/articles.ts";
export type CoverageArticle = Article;

export interface CoverageRequest {
  query: string;
  windowDays: number;
  maxArticles: number;
  fullTextOnly: boolean;
}

export interface CoverageResult {
  query: string;
  articles: CoverageArticle[];
  window?: { from: string; to: string };
}

export type CoverageEvent =
  | { type: "article"; article: CoverageArticle }
  | { type: "complete"; result: CoverageResult }
  | { type: "error"; error: string };
