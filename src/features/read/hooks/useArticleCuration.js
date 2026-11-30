import { useCallback, useRef, useState } from "react";

const EMPTY = Object.freeze({ added: [], hidden: [] });

/** What the planner added to and hid from this edition. The reader can undo every hide. */
export function useArticleCuration({ articlesRef, canHideRef, setArticles }) {
  const [curation, setCuration] = useState(EMPTY);
  const keepArticleIdsRef = useRef(new Set());

  const applyCuration = useCallback((result) => {
    if (!result) return;
    const current = articlesRef.current;
    const known = new Set(current.map(({ id }) => id));
    const added = (result.added ?? []).filter(({ id }) => !known.has(id));
    // Never take an article out from under a map the reader has started.
    const hidden = canHideRef.current ? (result.hidden ?? []).flatMap(({ articleId, reason, explanation }) => {
      const article = current.find(({ id }) => id === articleId);
      return article && !keepArticleIdsRef.current.has(articleId) ? [{ article, reason, explanation }] : [];
    }) : [];
    const hiddenIds = new Set(hidden.map(({ article }) => article.id));
    setArticles((list) => {
      const ids = new Set(list.map(({ id }) => id));
      return [...list.filter(({ id }) => !hiddenIds.has(id)), ...added.filter(({ id }) => !ids.has(id))];
    });
    setCuration((previous) => ({ added: [...previous.added, ...added], hidden: [...previous.hidden, ...hidden] }));
  }, [articlesRef, canHideRef, setArticles]);

  const restoreArticle = useCallback((articleId) => {
    const entry = curation.hidden.find(({ article }) => article.id === articleId);
    if (!entry) return;
    keepArticleIdsRef.current.add(articleId);
    setArticles((list) => list.some(({ id }) => id === articleId) ? list : [...list, entry.article]);
    setCuration((previous) => ({ ...previous, hidden: previous.hidden.filter(({ article }) => article.id !== articleId) }));
  }, [curation.hidden, setArticles]);

  const resetCuration = useCallback(() => {
    keepArticleIdsRef.current = new Set();
    setCuration(EMPTY);
  }, []);

  return { applyCuration, curation, keepArticleIdsRef, resetCuration, restoreArticle };
}
