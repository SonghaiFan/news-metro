import { useCallback } from "react";

/** Maps renderer focus events back to the article callbacks owned by the app. */
export function usePathArticleInteractions({
  articleById,
  onArticleInteraction,
  onHoverArticles,
  onOpen,
  onSelect,
  pathArticlesByNodeId,
}) {
  const pathArticleSelection = useCallback((focus) => {
    onArticleInteraction();
    const articleIds = focus?.articleIds?.length
      ? focus.articleIds
      : focus?.articleId
        ? [focus.articleId]
        : pathArticlesByNodeId.get(focus?.nodeId) ?? [];
    return {
      article: articleById.get(articleIds[0]) ?? null,
      articleIds,
      focus: { stationId: focus?.stationId ?? focus?.nodeId ?? null },
    };
  }, [articleById, onArticleInteraction, pathArticlesByNodeId]);

  const selectPathArticle = useCallback((focus) => {
    const selection = pathArticleSelection(focus);
    onSelect?.(selection.article, selection.articleIds, selection.focus);
  }, [onSelect, pathArticleSelection]);
  const openPathArticle = useCallback((focus) => {
    const selection = pathArticleSelection(focus);
    onOpen?.(selection.article, selection.articleIds, selection.focus);
  }, [onOpen, pathArticleSelection]);
  const hoverPathArticles = useCallback((focus) => {
    const articleIds = focus?.articleId
      ? [focus.articleId]
      : pathArticlesByNodeId.get(focus?.nodeId) ?? [];
    onHoverArticles?.(articleIds, focus);
  }, [onHoverArticles, pathArticlesByNodeId]);

  return { hoverPathArticles, openPathArticle, selectPathArticle };
}
