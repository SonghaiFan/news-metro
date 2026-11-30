export const ARTICLE_MAP_BOUNDS = Object.freeze({
  left: 120,
  right: 1640,
  top: 130,
  bottom: 770,
});

export const STATION_RADIUS_PX = 8;

const DAY_MS = 86_400_000;

function finiteSemanticY(value) {
  return Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
}

export function createArticleProjector(articles) {
  const times = articles
    .map((article) => Date.parse(article.timestamp))
    .filter(Number.isFinite);
  const start = times.length ? Math.min(...times) : 0;
  const end = times.length ? Math.max(...times) : start + DAY_MS;
  const span = Math.max(end - start, DAY_MS);
  const width = ARTICLE_MAP_BOUNDS.right - ARTICLE_MAP_BOUNDS.left;
  const height = ARTICLE_MAP_BOUNDS.bottom - ARTICLE_MAP_BOUNDS.top;

  return (article) => {
    const timestamp = Date.parse(article.timestamp);
    const timeRatio = Number.isFinite(timestamp)
      ? (timestamp - start) / span
      : 0;
    const semanticY = finiteSemanticY(article.semanticY);
    return {
      x: ARTICLE_MAP_BOUNDS.left + timeRatio * width,
      y: ARTICLE_MAP_BOUNDS.top + ((1 - semanticY) / 2) * height,
      semanticY,
    };
  };
}
