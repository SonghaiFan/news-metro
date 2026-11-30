const DIRECTION_LABELS = {
  previous: "earlier",
  next: "later",
};

export function ArticleReaderNeighbors({
  articleById,
  neighborGroups,
  onSelectArticle,
}) {
  if (!neighborGroups.length) return null;
  return <nav className="map-reader-neighbors" aria-label="Connected stations on this article route">
    {neighborGroups.map((group) => <div
      key={group.direction}
      className="map-reader-neighbor-group"
      data-direction={group.direction}
      role="group"
      aria-label={`Stations ${DIRECTION_LABELS[group.direction] ?? group.direction} of the current station`}
    >{group.neighbors.map((neighbor) => {
        const neighborArticleIds = neighbor.station.readerArticleIds?.length
          ? neighbor.station.readerArticleIds
          : neighbor.station.articleIds;
        const targetArticle = [neighbor.station.representativeArticleId, ...neighborArticleIds]
          .map((articleId) => articleById.get(articleId))
          .find(Boolean);
        if (!targetArticle) return null;
        const articleCount = neighborArticleIds.length;
        return <button
          key={neighbor.id}
          className="map-reader-neighbor"
          type="button"
          data-route-id={neighbor.trackIds[0]}
          style={{ "--route-color": neighbor.routeColor }}
          aria-label={`Go to ${DIRECTION_LABELS[neighbor.direction] ?? neighbor.direction} station ${neighbor.station.name}, ${articleCount} ${articleCount === 1 ? "article" : "articles"}`}
          onClick={() => onSelectArticle?.(targetArticle, neighborArticleIds, {
            stationId: neighbor.station.id,
            travelTrackIds: neighbor.trackIds,
          })}
        ><span aria-hidden="true">{neighbor.arrow}</span><small>{neighbor.station.name}</small></button>;
      })}</div>)}
  </nav>;
}
