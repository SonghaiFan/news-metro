const NON_CONTENT_IMAGE_HINT = /(?:^|[\W_])(?:default[\W_]*(?:image|img|photo)|image[\W_]*unavailable|missing[\W_]*(?:image|img|photo)|no[\W_]*(?:image|img|photo)|placeholder)(?:[\W_]|$)/i;
const IMAGE_CHROME_HINT = /(?:^|[\W_])(?:ad|advert|avatar|badge|banner|favicon|icon|logo|promo(?:tion)?|share|social|source[\W_]*logos?|sponsor(?:ed)?|subscribe|telegram)(?:[\W_]|$)/i;

export function isContentImageSource(source) {
  return Boolean(source)
    && !NON_CONTENT_IMAGE_HINT.test(source)
    && !IMAGE_CHROME_HINT.test(source);
}

export function isContentImageSize(width, height) {
  const numericWidth = Number(width);
  const numericHeight = Number(height);
  return numericWidth >= 240
    && numericHeight >= 140;
}

/** Keep editorial images same-origin so readers, Paper.js and exports share one source. */
export function articleImageProxyUrl(source) {
  if (!isContentImageSource(source)) return null;
  return `/api/map-cover?src=${encodeURIComponent(source)}`;
}

function imageKey(source) {
  return String(source).trim().replace(/[?#].*$/, "").toLowerCase();
}

/**
 * Decide how far each article's image may be trusted as editorial art.
 *
 * - `full`: a content image with known, photo-sized dimensions.
 * - `unverified`: a content image whose size the source did not report. It
 *   may take any frame, but the card verifies the decoded size on load and
 *   drops the image if it turns out to be an icon.
 * - `null`: no image, a rejected source, a known-too-small image, or an
 *   image shared by several articles (publisher furniture such as a default
 *   og:image), which is never shown.
 */
export function assignEditorialArt(articles) {
  const occurrences = new Map();
  articles.forEach((article) => {
    if (!isContentImageSource(article?.image_url)) return;
    const key = imageKey(article.image_url);
    occurrences.set(key, (occurrences.get(key) ?? 0) + 1);
  });
  return new Map(articles.map((article) => {
    if (!isContentImageSource(article?.image_url)) return [article?.id, null];
    if ((occurrences.get(imageKey(article.image_url)) ?? 0) > 1) return [article.id, null];
    const width = Number(article.image_width);
    const height = Number(article.image_height);
    if (width > 0 && height > 0) {
      return [article.id, isContentImageSize(width, height) ? "full" : null];
    }
    return [article.id, "unverified"];
  }));
}
