import { useMemo } from "react";
import { articleMapLayoutKey } from "@/lib/map/articleGeometry";
import { articleNodes } from "@/lib/map/displayResolution";

/** Keeps content hydration changes from rebuilding the map's stable geometry. */
export function useArticleMapGeometry(articles, verticalTime) {
  const mapLayoutKey = useMemo(() => articleMapLayoutKey(articles), [articles]);
  // Full-text hydration changes article objects but not map geometry.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const nodes = useMemo(
    () => articleNodes(articles, { verticalTime }),
    [mapLayoutKey, verticalTime],
  );
  const articleById = useMemo(
    () => new Map(articles.map((article) => [article.id, article])),
    [articles],
  );
  const articleSetKey = useMemo(
    () => articles.map(({ id }) => id).sort().join("\u0000"),
    [articles],
  );
  const semanticLayoutKey = useMemo(
    () => articles.map(({ id, semanticY }) => `${id}:${semanticY}`).sort().join("\u0000"),
    [articles],
  );
  const { start, span } = useMemo(() => {
    const times = articles
      .map((article) => Date.parse(article.timestamp))
      .filter(Number.isFinite);
    const first = times.length ? Math.min(...times) : Date.now();
    const last = times.length ? Math.max(...times) : first;
    return { start: first, span: Math.max(last - first, 86_400_000) };
  }, [articles]);

  return { articleById, articleSetKey, mapLayoutKey, nodes, semanticLayoutKey, span, start };
}
