export function stationArticleIds(station) {
  if (!station) return [];
  if (station.readerArticleIds?.length) return station.readerArticleIds;
  if (station.articleIds?.length) return station.articleIds;
  return station.articleId ? [station.articleId] : [];
}

export function mapResolutionSummary(map) {
  return {
    stationCount: map?.stations().length ?? 0,
    segmentCount: map?.segments().length ?? 0,
    connectionCount: map?.connections.length ?? 0,
  };
}
