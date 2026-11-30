// Observed publisher/template residue. Keep this separate from structural article
// extraction so every entry is easy to audit, delete, or scope to an adapter later.
// Do not add general HTML, readability, or security rules here.
export const ARTICLE_CLEANUP_BLACKLIST = Object.freeze({
  imageHints: Object.freeze([
    "cv-",
    "telegram",
    "follow",
    "subscribe",
    "signup",
  ]),
  exactBlocks: Object.freeze([
    "ai summary",
    "show",
    "分享",
    "see what traders are focused on",
    "view analytics →",
    "prediction banner",
    "predictions markets",
  ]),
  textFragments: Object.freeze([
    "got a tip",
    "prediction-markets",
    "prediction banner",
  ]),
  promotionalFragments: Object.freeze([
    "trade now",
    "sign up now",
    "welcome pack",
    "follow the crypto times on google news to stay updated",
    "join our official telegram group",
    "download app",
    "zero fee",
    "buy usdt",
    "read us on",
    "telegram",
    "sends",
  ]),
  sourceLinkPrefixes: Object.freeze([
    "read the article at",
    "read the full article at",
  ]),
  trailingHeadings: Object.freeze([
    "tagged",
  ]),
  embeddedModuleLabels: Object.freeze([
    "recommended video",
    "watch now",
    "watch here",
  ]),
  summaryStartBlocks: Object.freeze([
    "ai summary",
  ]),
});

function normalized(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

function hasFragment(value, fragments) {
  const text = normalized(value);
  return fragments.some((fragment) => text.includes(fragment));
}

export function hasBlacklistedImageHint(value) {
  return hasFragment(value, ARTICLE_CLEANUP_BLACKLIST.imageHints);
}

export function isBlacklistedExactBlock(value) {
  return ARTICLE_CLEANUP_BLACKLIST.exactBlocks.includes(normalized(value).replace(/[:：]$/, ""));
}

export function hasBlacklistedTextFragment(value) {
  return hasFragment(value, ARTICLE_CLEANUP_BLACKLIST.textFragments);
}

export function hasBlacklistedPromotionFragment(value) {
  return hasFragment(value, ARTICLE_CLEANUP_BLACKLIST.promotionalFragments);
}

export function hasBlacklistedSourceLinkPrefix(value) {
  const text = normalized(value);
  return ARTICLE_CLEANUP_BLACKLIST.sourceLinkPrefixes.some((prefix) => text.startsWith(prefix));
}

export function isBlacklistedTrailingHeading(value) {
  return ARTICLE_CLEANUP_BLACKLIST.trailingHeadings.includes(normalized(value).replace(/[:：]$/, ""));
}

export function isBlacklistedEmbeddedModuleLabel(value) {
  return ARTICLE_CLEANUP_BLACKLIST.embeddedModuleLabels.includes(normalized(value));
}

export function isBlacklistedSummaryStart(value) {
  return ARTICLE_CLEANUP_BLACKLIST.summaryStartBlocks.includes(normalized(value));
}

export function isBlacklistedSyndicationNotice(value) {
  return /\b(?:this post|this article).{0,160}(?:first|originally) appeared on\b/i.test(String(value ?? ""));
}
