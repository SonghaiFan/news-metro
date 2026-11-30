"use client";

import { useMemo, useRef, type RefObject } from "react";
import type { Article } from "@/domain/articles";

interface ArticleIndex {
  articleById: Map<string, Article>;
  articleByIdRef: RefObject<Map<string, Article>>;
}

/** Hydration refreshes the index; unrelated canvas state reuses it. */
export function useArticleIndex(articles: Article[]): ArticleIndex {
  const articleById = useMemo(() => new Map(articles.map(article => [article.id, article])), [articles]);
  const articleByIdRef = useRef(articleById);
  articleByIdRef.current = articleById;
  return { articleById, articleByIdRef };
}
