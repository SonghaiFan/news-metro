import { useMemo } from "react";
import { mapReaderContext } from "@/lib/map/mapRelations";

export function useArticleReaderContext({
  article,
  articles,
  mapRelations,
  stackArticleIds,
}) {
  const articleById = useMemo(
    () => new Map(articles.map((candidate) => [candidate.id, candidate])),
    [articles],
  );
  const readerContext = useMemo(
    () => mapReaderContext(mapRelations, article?.id),
    [article?.id, mapRelations],
  );
  const neighborGroups = useMemo(() => {
    const groupsByDirection = new Map();
    (readerContext?.neighbors ?? []).forEach((neighbor) => {
      const group = groupsByDirection.get(neighbor.direction) ?? {
        direction: neighbor.direction,
        arrow: neighbor.arrow,
        neighbors: [],
      };
      group.neighbors.push(neighbor);
      groupsByDirection.set(neighbor.direction, group);
    });
    return [...groupsByDirection.values()];
  }, [readerContext]);
  const stationArticleIds = stackArticleIds.length
    ? stackArticleIds
    : readerContext?.station.readerArticleIds?.length
      ? readerContext.station.readerArticleIds
      : readerContext?.station.articleIds ?? [];
  const stationArticles = stationArticleIds
    .map((articleId) => articleById.get(articleId))
    .filter(Boolean);
  const hasArticleStack = stationArticles.length > 1;
  const currentStackIndex = Math.max(
    0,
    stationArticles.findIndex((candidate) => candidate.id === article?.id),
  );

  return {
    articleById,
    currentStackIndex,
    hasArticleStack,
    neighborGroups,
    nextStackArticle: hasArticleStack
      ? stationArticles[(currentStackIndex + 1) % stationArticles.length]
      : null,
    previousStackArticle: hasArticleStack
      ? stationArticles[(currentStackIndex - 1 + stationArticles.length) % stationArticles.length]
      : null,
    readerContext,
    stationArticleIds,
    stationArticles,
  };
}
