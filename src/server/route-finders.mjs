import { ROUTE_FINDER_DEFINITIONS } from "../domain/routeFinders.js";

const implementations = {
  article_order: async ({ stations, selector }) => {
    if (selector.kind !== "article_ids" || !selector.articleIds.length) throw new Error("Drawn article order needs an article_ids selection.");
    const byArticle = new Map(stations.flatMap((station) => station.articleIds.map((id) => [id, station.id])));
    return [...new Set(selector.articleIds.map((id) => byArticle.get(id)).filter(Boolean))];
  },
  chronological: async ({ stations }) => stations.map(({ id }) => id),
  coverage_path: async ({ stations, articles, strategy, embeddings, findPath }) => {
    if (stations.length < 2) return stations.map(({ id }) => id);
    const entries = [...new Set(stations.flatMap(({ articleIds }) => articleIds))]
      .map((id) => [id, String(articles.get(id)?.embeddingText ?? "").trim()]);
    if (entries.some(([, text]) => !text)) throw new Error("Every article selected for a coverage route needs embedding text.");
    const result = await embeddings(entries);
    const vectors = new Map(entries.map(([id], index) => [id, result.vectors[index]]));
    return findPath(stations.map((station) => ({ ...station, time: station.timeMs })), vectors,
      { maxRoutes: 1, maxStations: strategy.maxStops || 8, connections: [] }).stationIds;
  },
};

export const routeFinders = new Map(ROUTE_FINDER_DEFINITIONS.map((definition) => {
  if (!implementations[definition.id]) throw new Error(`Missing route finder: ${definition.id}`);
  return [definition.id, { ...definition, generate: implementations[definition.id] }];
}));

export async function runRouteFinder(kind, context) {
  const finder = routeFinders.get(kind);
  if (!finder) throw new Error(`Unregistered route finder: ${kind}`);
  return finder.generate(context);
}
