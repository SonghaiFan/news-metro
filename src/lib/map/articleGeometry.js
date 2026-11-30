export {
  ARTICLE_MAP_BOUNDS,
  createArticleProjector,
} from "@/domain/frameCoordinates.js";

export function articleMapLayoutKey(articles) {
  return JSON.stringify(articles
    .map(({ id, timestamp, semanticY, embeddingText }) => [
      id,
      timestamp,
      semanticY,
      embeddingText,
    ])
    .sort(([firstId], [secondId]) => String(firstId).localeCompare(String(secondId))));
}
