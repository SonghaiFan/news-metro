"use client";

import { useEffect, useMemo, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { Article } from "@/domain/articles";
import { createArticleHydrator, type ArticleHydrator } from "@/features/read/services/articleHydrator";
import { updateHydratedArticle, updateHydratedArticles } from "@/features/read/services/hydrationUpdates";

type StateSetter<Value> = Dispatch<SetStateAction<Value>>;
interface ArticleHydrationOptions {
  isReading: boolean;
  editionKey: string;
  articlesRef: RefObject<Article[]>;
  setArticles: StateSetter<Article[]>;
  setSelected: StateSetter<Article | null>;
  setReaderArticle: StateSetter<Article | null>;
  setLinkedArticleIds: StateSetter<string[]>;
  setMapHoveredArticleIds: StateSetter<string[]>;
}

export function useArticleHydration({ isReading, editionKey, articlesRef, setArticles, setSelected,
  setReaderArticle, setLinkedArticleIds, setMapHoveredArticleIds }: ArticleHydrationOptions): ArticleHydrator {
  const hydrator = useMemo(() => createArticleHydrator(event => {
    setArticles(current => updateHydratedArticles(current, event));
    setSelected(current => updateHydratedArticle(current, event, false));
    setReaderArticle(current => updateHydratedArticle(current, event));
    if ((event.kind === "resolved" || event.kind === "cached") && event.article.content_status === "irrelevant") {
      setLinkedArticleIds(current => current.filter(id => id !== event.article.id));
      setMapHoveredArticleIds(current => current.filter(id => id !== event.article.id));
    }
  }), [setArticles, setSelected, setReaderArticle, setLinkedArticleIds, setMapHoveredArticleIds]);

  useEffect(() => () => hydrator.reset(), [hydrator]);
  useEffect(() => {
    if (!isReading) return;
    // Read finishes the whole edition; visible stories can promote their requests.
    articlesRef.current.forEach(article => {
      if (article.content_status !== "ok") void hydrator.hydrate(article);
    });
  }, [editionKey, isReading, articlesRef, hydrator]);
  return hydrator;
}
