import { articleImageProxyUrl } from "@/lib/articles/articleImage.js";

/** Returns a same-origin source only for editorial images that may appear in map annotations. */
export function stationCoverImageUrl(article) {
  return articleImageProxyUrl(article?.image_url);
}
