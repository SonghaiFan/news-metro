import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import { dirname, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { Defuddle } from "defuddle/node";
import { JSDOM } from "jsdom";
import {
  hasBlacklistedImageHint,
  hasBlacklistedPromotionFragment,
  hasBlacklistedSourceLinkPrefix,
  hasBlacklistedTextFragment,
  isBlacklistedEmbeddedModuleLabel,
  isBlacklistedExactBlock,
  isBlacklistedSummaryStart,
  isBlacklistedSyndicationNotice,
  isBlacklistedTrailingHeading,
} from "./article-cleanup-blacklist.mjs";
import { fetchPublisherPageWithCrawlee } from "./crawlee-publisher.mjs";
import { resolveGoogleNewsUrlWithPlaywright } from "./google-news-playwright.mjs";

const ARTICLE_CONCURRENCY = 5;
const GOOGLE_NEWS_TIMEOUT_MS = 3_000;
const PUBLISHER_TIMEOUT_MS = 4_000;
const MAX_ARTICLE_HTML = 2_000_000;
const MAX_BROWSER_ARTICLE_HTML = 3_000_000;
const MAX_ARTICLE_TEXT = 20_000;
const MAX_ARTICLE_MARKDOWN = 30_000;
const MAX_REDIRECTS = 5;
const CONTENT_CACHE_VERSION = 31;
const URL_CACHE_VERSION = 1;
const BROWSER_USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126 Safari/537.36";

const QUERY_STOP_WORDS = new Set(["and", "for", "from", "how", "news", "the", "what", "why", "with"]);
const UI_IMAGE_HINT = /(?:^|[\W_])(?:avatar|author[\W_]*(?:image|photo|portrait)|banner|button|default[\W_]*(?:image|img|photo)|font[\W_]*size|icon|image[\W_]*unavailable|logo|media[\W_]*ad|missing[\W_]*(?:image|img|photo)|no[\W_]*(?:image|img|photo)|placeholder|print(?:er)?|promo(?:tion)?|share|sponsor(?:ed)?|toolbar)(?:[\W_]|$)/i;
const SOCIAL_ICON_SOURCE = /(?:^|[\/_.-])(?:facebook|instagram|linkedin|pinterest|qq|reddit|telegram|tiktok|twitter|vimeo|wechat|weibo|weixin|whatsapp|youtube)(?:[_.-](?:icon|logo|share))?\.(?:avif|gif|jpe?g|png|svg|webp)(?:$|[?#])/i;
const SOCIAL_SHARE_URL = /(?:facebook\.com\/(?:sharer|share)|(?:twitter|x)\.com\/intent|linkedin\.com\/share|pinterest\.[^/]+\/pin|reddit\.com\/submit|telegram\.me\/share|wa\.me\/|api\.whatsapp\.com\/send|weibo\.com\/share)/i;
const NON_ARTICLE_CONTAINER_HINT = /(?:^|[\s_-])(?:author(?:[\s_-](?:bio|card|profile))?|audio[\s_-]*(?:player|widget)|byline|comments?|engagement(?:[\s_-]*bar)?|footer|like[\s_-]*bar|navigation|operation(?:-bar)?|podcast|profile|reaction(?:s|[\s_-]*bar)?|related|share(?:-bar)?|social-(?:share|follow|tools?)|toolbar|disclaim\w*|promo(?:tion)?)(?:$|[\s_-])/i;
const ACCESS_GATE_CONTAINER_HINT = /(?:^|[\s_-])(?:account|gate|lock|login|paywall|premium|register|signup|subscribe|subscription)(?:$|[\s_-])/i;
const ACCESS_GATE_CTA = /\b(?:create (?:your )?(?:free )?account|register(?:\s+(?:for|to))?|sign(?:\s|-)?up|subscribe|start (?:your )?free trial|unlock (?:this )?(?:article|story|content)|continue reading)\b/i;
const ACCESS_GATE_SIGNAL = /\b(?:account|premium|subscriber|subscription|free trial|no credit card|keep reading|continue reading|full access|unlimited access)\b/gi;
const CONVERSATIONAL_ASSISTANT_PROMPT = /\b(?:how may i help you(?: today)?|ask (?:me|a) question|got a follow-up question|questions? about this article)\b/i;

function normalizedText(value) {
  return String(value ?? "").toLowerCase().replace(/\s+/g, " ").trim();
}

function queryTokens(query) {
  return [...new Set(normalizedText(query).match(/[\p{L}\p{N}]+/gu) ?? [])]
    .filter((token) => token.length >= 3 && !QUERY_STOP_WORDS.has(token));
}

function occurrenceCount(text, value) {
  return value ? text.split(value).length - 1 : 0;
}

function keywordHits(text, query) {
  const normalized = normalizedText(text);
  const phrase = normalizedText(query);
  const tokens = queryTokens(query);
  return occurrenceCount(normalized, phrase) * (tokens.length > 1 ? 3 : 1)
    + tokens.reduce((sum, token) => sum + occurrenceCount(normalized, token), 0);
}

function articleBodyMatchesQuery(text, query) {
  const terms = normalizedText(query).match(/[\p{L}\p{N}]+/gu)
    ?.filter((term) => !QUERY_STOP_WORDS.has(term)) ?? [];
  if (!terms.length) return true;
  const bodyTerms = new Set(normalizedText(text).match(/[\p{L}\p{N}]+/gu) ?? []);
  return terms.every((term) => bodyTerms.has(term));
}

function sentenceCount(text) {
  return (text.match(/[.!?](?=\s|$)/g) ?? []).length;
}

function imageContext(image) {
  return [image, image.parentElement, image.parentElement?.parentElement]
    .map((node) => `${node?.getAttribute("class") ?? ""} ${node?.getAttribute("style") ?? ""}`)
    .join(" ");
}

function isHiddenImage(image) {
  if (image.closest("[hidden], [aria-hidden='true']")) return true;
  for (let node = image; node; node = node.parentElement) {
    if (/(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(node.getAttribute("style") ?? "")) return true;
  }
  return false;
}

function sourceDimension(source, name) {
  try {
    const url = new URL(source, "https://image.invalid");
    const explicit = Number.parseInt(url.searchParams.get(name) ?? url.searchParams.get(name[0]), 10);
    if (Number.isFinite(explicit)) return explicit;
    const paired = decodeURIComponent(url.pathname).match(/(?:^|[^\d])(\d{2,5})[x×](\d{2,5})(?:[^\d]|$)/i);
    if (paired) return Number.parseInt(name === "width" ? paired[1] : paired[2], 10);
    if (name === "width") {
      const widthOnly = decodeURIComponent(url.pathname).match(/\/(\d{3,5})(?:\/(?=[^/]+$)|$)/)?.[1];
      const width = Number.parseInt(widthOnly, 10);
      return Number.isFinite(width) && (width < 1900 || width > 2100) ? width : Number.NaN;
    }
    return Number.NaN;
  } catch {
    return Number.NaN;
  }
}

function imageDimension(image, name) {
  const explicit = Number.parseInt(
    image.getAttribute(`data-reader-${name}`) ?? image.getAttribute(name),
    10,
  );
  return Number.isFinite(explicit)
    ? explicit
    : sourceDimension(image.getAttribute("src"), name);
}

function isRejectedImageSource(source) {
  const width = sourceDimension(source, "width");
  const height = sourceDimension(source, "height");
  return Number.isFinite(width) && Number.isFinite(height)
    && ((width <= 128 && height <= 128) || width === height);
}

function isRejectedLeadImageSource(source) {
  return !source
    || UI_IMAGE_HINT.test(source)
    || SOCIAL_ICON_SOURCE.test(source)
    || isRejectedImageSource(source);
}

function isSocialShareImage(image) {
  const source = image.getAttribute("src") ?? "";
  const link = image.closest("a[href]")?.getAttribute("href") ?? "";
  return SOCIAL_ICON_SOURCE.test(source) || SOCIAL_SHARE_URL.test(link);
}

function isArticleImage(image) {
  if (!image?.getAttribute("src")) return false;
  const hint = [
    image.getAttribute("src"),
    image.getAttribute("alt"),
    image.getAttribute("class"),
    image.getAttribute("id"),
    imageContext(image),
  ].filter(Boolean).join(" ");
  const renderedWidth = Number.parseInt(image.getAttribute("data-reader-width"), 10);
  const renderedHeight = Number.parseInt(image.getAttribute("data-reader-height"), 10);
  const width = imageDimension(image, "width");
  const height = imageDimension(image, "height");
  const sourceWidth = Number.parseInt(image.getAttribute("width"), 10)
    || sourceDimension(image.getAttribute("src"), "width");
  const sourceHeight = Number.parseInt(image.getAttribute("height"), 10)
    || sourceDimension(image.getAttribute("src"), "height");
  const hasRenderedSize = Number.isFinite(renderedWidth) && Number.isFinite(renderedHeight);
  return !isHiddenImage(image)
    && !UI_IMAGE_HINT.test(hint)
    && !isSocialShareImage(image)
    && !(hasRenderedSize && renderedWidth <= 64 && renderedHeight <= 64)
    && !(!hasRenderedSize && width <= 128 && height <= 128)
    && sourceWidth !== sourceHeight;
}

function isLeadImageResolution(image) {
  const width = imageDimension(image, "width");
  const height = imageDimension(image, "height");
  if (Number.isFinite(width) && Number.isFinite(height)) return width >= 320 && height >= 180;
  if (Number.isFinite(width)) return width >= 320;
  return true;
}

function sameImageSource(leftSource, rightSource, baseUrl) {
  if (!leftSource || !rightSource) return false;
  try {
    const left = new URL(leftSource, baseUrl);
    const right = new URL(rightSource, baseUrl);
    if (left.href === right.href) return true;
    const leftName = decodeURIComponent(left.pathname.split("/").at(-1)).toLowerCase();
    const rightName = decodeURIComponent(right.pathname.split("/").at(-1)).toLowerCase();
    return leftName.length > 8 && leftName === rightName;
  } catch {
    return false;
  }
}

function articleImageScore(image, metadataImage, url) {
  const width = imageDimension(image, "width");
  const height = imageDimension(image, "height");
  const estimatedArea = Number.isFinite(width) && Number.isFinite(height)
    ? width * height
    : Number.isFinite(width) ? width * width * 0.6 : 1;
  return Math.log2(Math.max(estimatedArea, 1))
    + (sameImageSource(image.getAttribute("src"), metadataImage, url) ? 3 : 0)
    + (image.closest("figure, picture") ? 1 : 0);
}

function isMetadataCard(element) {
  if (element.tagName !== "DIV") return false;
  const text = element.textContent.replace(/\s+/g, " ").trim();
  const signals = [
    /\b(?:source|author|published)\b/i,
    /\b\d+\s*(?:min|minute|hour|day)s?\s*(?:read|ago)\b/i,
    /\b\d{1,2}[:/.\-]\d{1,2}\b/,
  ].filter((pattern) => pattern.test(text)).length;
  return text.length < 300 && signals >= 2
    && ![...element.querySelectorAll("p")]
      .some((paragraph) => paragraph.textContent.length > 160 && sentenceCount(paragraph.textContent) >= 2);
}

function isDynamicMarketWidget(element) {
  if (element.matches("article, main, body, [role='article']")) return false;
  const text = element.textContent.replace(/\s+/g, " ").trim();
  if (text.length < 40 || text.length > 2_200) return false;
  const hasArticleProse = [...element.querySelectorAll("p")]
    .some((paragraph) => paragraph.textContent.length > 180 && sentenceCount(paragraph.textContent) >= 2);
  if (hasArticleProse) return false;
  const identity = ["class", "id", "role", "aria-label"]
    .map((name) => element.getAttribute(name) ?? "").join(" ");
  const marketSignals = [
    /\b(?:nasdaq|nyse|asx|lse|tsx|hkex|nysearca|bse|nse)\s*:\s*[A-Z]{1,6}\b/i,
    /\b(?:current|share|stock)\s+price\b/i,
    /\bmarket\s+cap(?:italization)?\b/i,
    /\b(?:day'?s?|52[\s-]?(?:week|wk)|year)\s+range\b/i,
    /\b(?:volume|avg\.?\s+vol(?:ume)?|dividend\s+yield|p\/e(?:\s+ratio)?)\b/i,
    /\b(?:1D|5D|1M|3M|6M|YTD|1Y|5Y)\b/,
  ].filter((pattern) => pattern.test(text)).length;
  const hasChartSurface = Boolean(element.querySelector("svg, [role='img']"));
  const hasWidgetIdentity = /(?:chart|ticker|quote|stock|market|price|finance|financial)/i.test(identity);
  const hasPanelLayout = /(?:^|[\s_-])(?:flex|grid)(?:$|[\s_-])/i.test(identity)
    && /(?:^|[\s_-])(?:border|card|rounded|shadow)(?:$|[\s_-])/i.test(identity);
  return marketSignals >= 3 && (hasChartSurface || hasWidgetIdentity || hasPanelLayout);
}

function hasLongArticleProse(element) {
  return [...element.querySelectorAll("p")]
    .some((paragraph) => paragraph.textContent.length > 180 && sentenceCount(paragraph.textContent) >= 2);
}

function elementIdentity(element) {
  return ["class", "id", "role", "aria-label", "style"]
    .map((name) => element.getAttribute(name) ?? "").join(" ");
}

function isLayoutContainer(element) {
  return /(?:^|[\s_-])(?:flex|grid|carousel|slider|tiles?|cards?)(?:$|[\s_-])|display\s*:\s*(?:flex|grid)/i
    .test(elementIdentity(element));
}

function isStructuredNonArticleWidget(element) {
  if (element.matches("article, main, body, [role='article']") || !isLayoutContainer(element)) return false;
  const text = element.textContent.replace(/\s+/g, " ").trim();
  if (text.length === 0 || text.length > 2_200 || hasLongArticleProse(element)) return false;
  const links = [...element.querySelectorAll("a")];
  const linkLength = links.reduce((sum, link) => sum + link.textContent.replace(/\s+/g, " ").trim().length, 0);
  const linkDense = links.length >= 3 && linkLength / Math.max(text.length, 1) >= 0.55;
  const mediaCount = element.querySelectorAll("img, picture, video, audio, source, svg, [role='img']").length;
  const hasDuration = /\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/.test(text);
  const controlCount = element.querySelectorAll("button, input, select, textarea, [role='button']").length;
  const compactCards = [...element.children].filter((child) => {
    const childText = child.textContent.replace(/\s+/g, " ").trim();
    return childText.length > 0
      && childText.length <= 320
      && sentenceCount(childText) <= 1
      && Boolean(child.querySelector("a, img, picture, video, audio, [role='img']"));
  }).length;
  return (mediaCount >= 1 && hasDuration)
    || (compactCards >= 3 && (links.length >= 2 || mediaCount >= 2))
    || linkDense
    || (controlCount >= 1 && (mediaCount >= 1 || links.length >= 2));
}

function accessGateSignalCount(text) {
  return [...text.matchAll(ACCESS_GATE_SIGNAL)].length;
}

function isAccountAccessGate(element) {
  if (element.matches("article, main, body, [role='article']")) return false;
  const text = element.textContent.replace(/\s+/g, " ").trim();
  if (text.length === 0 || text.length > 1_200 || !ACCESS_GATE_CTA.test(text)) return false;
  const identity = ["class", "id", "role", "aria-label"]
    .map((name) => element.getAttribute(name) ?? "").join(" ");
  const benefitCount = [...element.querySelectorAll("li")]
    .filter((item) => item.textContent.replace(/\s+/g, " ").trim().length > 0).length;
  return accessGateSignalCount(text) >= 2
    && (benefitCount >= 2 || ACCESS_GATE_CONTAINER_HINT.test(identity));
}

function isConversationalAssistantWidget(element) {
  if (element.matches("article, main, body, [role='article']")) return false;
  const text = element.textContent.replace(/\s+/g, " ").trim();
  return text.length > 0
    && text.length <= 1_000
    && CONVERSATIONAL_ASSISTANT_PROMPT.test(text)
    && !hasLongArticleProse(element);
}

function isMediaPlaylistList(element) {
  if (!element.matches("ul, ol")) return false;
  const items = [...element.children].filter((child) => child.tagName === "LI");
  if (items.length < 3) return false;
  return items.every((item) => {
    const text = item.textContent.replace(/\s+/g, " ").trim();
    const hasMedia = Boolean(item.querySelector("img, picture, video, source, [role='img']"));
    const hasDuration = /\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/.test(text);
    return text.length > 0 && text.length <= 360 && sentenceCount(text) <= 1 && (hasMedia || hasDuration);
  });
}

function isMediaPlaylistWidget(element) {
  if (element.matches("article, main, body, [role='article']") || hasLongArticleProse(element)) return false;
  if (isMediaPlaylistList(element)) return true;
  return [...element.querySelectorAll("ul, ol")].some(isMediaPlaylistList);
}

function isEmbeddedAudioPlayer(element) {
  if (element.matches("article, main, body, [role='article']") || hasLongArticleProse(element)) return false;
  const text = element.textContent.replace(/\s+/g, " ").trim();
  if (text.length === 0 || text.length > 1_200) return false;
  const identity = ["class", "id", "role", "aria-label"]
    .map((name) => element.getAttribute(name) ?? "").join(" ");
  const hasPlayerIdentity = /(?:podcast|audio[\s_-]*(?:player|widget))/i.test(identity);
  const hasDuration = /\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/.test(text);
  return hasPlayerIdentity && (hasDuration || Boolean(element.querySelector("audio, [aria-label*='listen' i]")));
}

function removeNonArticleContainers(document) {
  document.querySelectorAll("aside, footer, header, menu, nav, iframe, embed, object, form, canvas, script, style, noscript, template")
    .forEach((element) => element.remove());
  document.querySelectorAll("[class], [id], [role], [aria-label]").forEach((element) => {
    const identity = elementIdentity(element);
    if (NON_ARTICLE_CONTAINER_HINT.test(identity)
      || isMetadataCard(element)
      || isDynamicMarketWidget(element)
      || isStructuredNonArticleWidget(element)
      || isMediaPlaylistWidget(element)
      || isEmbeddedAudioPlayer(element)
      || isAccountAccessGate(element)
      || isConversationalAssistantWidget(element)) element.remove();
  });
  document.querySelectorAll("button, input, select, textarea").forEach((element) => element.remove());
}

function markArticleRoot(document, query) {
  const heading = document.querySelector("h1");
  let shell = heading?.closest("article, [role='article']") ?? heading?.parentElement;
  while (shell && shell !== document.body
    && (shell.textContent.replace(/\s+/g, " ").trim().length < 400
      || sentenceCount(shell.textContent) < 2)) {
    shell = shell.parentElement;
  }
  if (!shell || shell === document.body) return {};

  const candidates = [shell, ...shell.querySelectorAll("article, [role='article'], section, div")];
  const root = candidates.reduce((best, candidate) => {
    const text = candidate.textContent.replace(/\s+/g, " ").trim();
    const totalLength = text.length;
    if (totalLength < 300) return best;
    const linkLength = [...candidate.querySelectorAll("a")]
      .reduce((sum, link) => sum + link.textContent.replace(/\s+/g, " ").trim().length, 0);
    const linkRatio = linkLength / totalLength;
    const hits = keywordHits(text, query);
    if (query && hits) {
      const score = hits * 250 / Math.sqrt(Math.max(totalLength, 100) / 100)
        + Math.min(sentenceCount(text), 80) * 2
        - linkRatio * 300
        - Math.max(0, totalLength - 20_000) / 200;
      return score > best.score ? { element: candidate, score } : best;
    }
    if (query) return best;

    const paragraphs = [...candidate.querySelectorAll("p")];
    const paragraphLength = paragraphs.reduce(
      (sum, paragraph) => sum + paragraph.textContent.trim().length,
      0,
    );
    if (paragraphs.length < 2 || paragraphLength < 400 || !totalLength) return best;
    const directParagraphs = [...candidate.children].filter((child) => child.tagName === "P").length;
    const score = paragraphLength * (paragraphLength / totalLength) + directParagraphs * 100;
    return score > best.score ? { element: candidate, score } : best;
  }, { element: shell, score: 0 }).element;

  root.querySelectorAll("p").forEach((paragraph) => {
    const text = paragraph.textContent.replace(/\s+/g, " ").trim();
    const linkLength = [...paragraph.querySelectorAll("a")]
      .reduce((sum, link) => sum + link.textContent.replace(/\s+/g, " ").trim().length, 0);
    if ((text.length < 200 && linkLength / Math.max(text.length, 1) > 0.85)
      || /\b(?:this (?:post|article).{0,160}(?:first|originally) appeared on|read the (?:full )?article at)\b/i.test(text)) {
      paragraph.remove();
    }
  });
  root.setAttribute("data-defuddle-article-root", "");
  return {
    contentSelector: "[data-defuddle-article-root]",
    headingTitle: heading?.textContent.replace(/\s+/g, " ").trim(),
  };
}

function removeRepeatedTitle(markdown, title) {
  const heading = markdown.match(/^#{1,6}\s+(.+?)(?:\n+|$)/);
  return heading?.[1].trim() === title ? markdown.slice(heading[0].length).trimStart() : markdown;
}

function plainMarkdown(block) {
  return block
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[#>*+-]+\s*/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isUnsupportedMarkdownBlock(block) {
  const normalized = block.replace(/\\([\[\]<>])/g, "$1");
  return /\[\[[a-z][\w-]*:[^\]\r\n]+\]\]/i.test(normalized)
    || /<\s*\/?(?:iframe|embed|object|script|style|form|video|audio|canvas|svg)\b/i.test(normalized);
}

function normalizeMarkdownStructure(markdown) {
  return markdown
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, "")
    .replace(/\r\n?/g, "\n")
    .replace(/([.!?])\s*(#{1,6})\s+(?=\S)/g, "$1\n\n$2 ");
}

function isReferenceDefinitionBlock(block) {
  return /(?:^|\n)\[\^[^\]\r\n]+\]:\s*/.test(block);
}

function isPublisherImageBlock(block) {
  return /^!\[[^\]]*\]\([^)]*\)\s*$/i.test(block)
    && (/(?:banner|promo|advert|sponsor|share|social|logo|avatar|icon)/i.test(block)
      || hasBlacklistedImageHint(block));
}

function isOriginalArticleLinkBlock(block) {
  const text = plainMarkdown(block);
  return hasBlacklistedSourceLinkPrefix(text)
    || /^(?:original (?:article|source)|source:)\b/i.test(text);
}

function isPublisherStyleBlock(block) {
  return /@(?:media|supports|container|layer|keyframes|font-face)\b/i.test(block)
    && /[{}]/.test(block);
}

function isPromotionalBlock(block) {
  const text = plainMarkdown(block);
  const hasLink = /\[[^\]]+\]\([^)]+\)/.test(block);
  return hasLink && text.length <= 360
    && hasBlacklistedPromotionFragment(text);
}

function isSyndicationDisclosureBlock(block) {
  const text = plainMarkdown(block);
  return text.length <= 420
    && /\b(?:not been edited|auto-generated|automatically generated).{0,180}\b(?:syndicat\w*|feed)\b/i.test(text);
}

function isPublisherNoiseBlock(block) {
  const text = plainMarkdown(block);
  return isPublisherStyleBlock(block)
    || isReferenceDefinitionBlock(block)
    || isPublisherImageBlock(block)
    || isOriginalArticleLinkBlock(block)
    || /^(?:ad|advert|advertisement|sponsored(?: content)?)$/i.test(text)
    || /^share[:：]?$/i.test(text)
    || isBlacklistedExactBlock(text)
    || hasBlacklistedTextFragment(block)
    || isPromotionalBlock(block)
    || isSyndicationDisclosureBlock(block);
}

function isPlaceholderBlock(block) {
  return /^\\?--(?:\s+\\?--)*$/.test(plainMarkdown(block));
}

function isLocalizationKeyBlock(block) {
  const value = block.replace(/\\/g, "").replace(/^#{1,6}\s+/, "").trim();
  return /^_?[a-z][\w-]*(?:\.[\w-]+){2,}$/i.test(value);
}

function relatedSectionHeading(block) {
  return /^#{1,6}\s+(?:(?:more|latest|related|recommended|suggested|popular|trending)\s+(?:in\s+)?(?:news|stories|articles|posts|reads)|most\s+popular)\s*$/i.test(block);
}

function isLinkOnlyCard(block) {
  if (!/\]\([^)]+\)/.test(block)) return false;
  const residue = block
    .replace(/!?\[[\s\S]*?\]\([^)]+\)/g, "")
    .replace(/[\s>*_`~]/g, "");
  return residue.length === 0;
}

function isCardFeedLabel(block) {
  const text = plainMarkdown(block);
  return text.length > 0
    && text.length <= 90
    && sentenceCount(text) === 0
    && !isLinkOnlyCard(block);
}

function linkedCardFeedStart(blocks) {
  return blocks.findIndex((block, index) => {
    if (!isCardFeedLabel(block)) return false;
    const cardCount = blocks.slice(index + 1, index + 18)
      .filter(isLinkOnlyCard).length;
    return cardCount >= 3;
  });
}

function markdownLinks(block) {
  return [...block.matchAll(/!?\[[^\]]*\]\([^)\s]+(?:\s+['"][^)]*)?\)/g)];
}

function isLinkedListBlock(block) {
  const items = block.split("\n").filter((line) => /^\s*[-+*]\s+/.test(line));
  if (items.length < 3) return false;
  return items.every((item) => {
    const links = markdownLinks(item);
    const residue = item
      .replace(/^\s*[-+*]\s+/, "")
      .replace(/!?\[[^\]]*\]\([^)\s]+(?:\s+['"][^)]*)?\)/g, "")
      .replace(/[\s.,;:—–-]/g, "");
    return links.length >= 1 && residue.length === 0;
  });
}

function markdownWithoutLinks(block) {
  return block
    .replace(/!?\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/^[#>*+\-\d.)\s]+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function linkedDirectoryEntryCount(block) {
  return block.split("\n").filter((line) => {
    if (!/^\s*(?:[-+*]|\d+[.)])\s+/.test(line) || markdownLinks(line).length === 0) return false;
    return markdownWithoutLinks(line).replace(/[\s.,;:!?—–-]/g, "").length === 0;
  }).length;
}

function isHyperlinkDirectoryArticle(blocks) {
  const linkCount = blocks.reduce((sum, block) => sum + markdownLinks(block).length, 0);
  if (linkCount < 6) return false;

  const directoryEntries = blocks.reduce((sum, block) => (
    sum + linkedDirectoryEntryCount(block) + (isLinkOnlyCard(block) ? 1 : 0)
  ), 0);
  if (directoryEntries < 5 || directoryEntries < Math.ceil(linkCount * 0.6)) return false;

  return !blocks.some((block) => {
    const prose = markdownWithoutLinks(block);
    return prose.length >= 140 && sentenceCount(prose) >= 1;
  });
}

function isAffiliateShoppingList(block) {
  const items = block.split("\n").filter((line) => /^\s*[-+*]\s+/.test(line));
  if (items.length < 3) return false;
  const affiliateLinks = items.flatMap((item) => [...item.matchAll(/\]\((https?:\/\/[^)\s]+)/gi)])
    .filter(([, url]) => /(?:^|\/\/)(?:[^/]+\.)?(?:amzn\.to|amazon\.[a-z.]+)\//i.test(url));
  const commercialItems = items.filter((item) => /(?:[$€£]\s*\d|\b(?:reg\.?|sale|deal|save|discount|coupon|buy now)\b)/i.test(plainMarkdown(item)));
  return affiliateLinks.length >= Math.max(2, Math.ceil(items.length * 0.6))
    && commercialItems.length >= 2;
}

function isSocialOrSubscriptionBlock(block) {
  const text = plainMarkdown(block);
  return text.length <= 360
    && /\b(?:follow|sign up|subscribe|newsletter)\b/i.test(text)
    && markdownLinks(block).length >= 2;
}

function isAccessGateCallToAction(block) {
  return plainMarkdown(block).length <= 280 && ACCESS_GATE_CTA.test(plainMarkdown(block));
}

function isAccessGateBenefits(block) {
  const items = block.split("\n").filter((line) => /^\s*[-+*]\s+/.test(line));
  return items.length >= 2 && items.every((item) => plainMarkdown(item).length <= 220);
}

function removeEmbeddedAccessGates(blocks) {
  const discarded = new Set();
  blocks.forEach((block, index) => {
    if (!isAccessGateCallToAction(block)) return;
    const gate = blocks.slice(index, index + 4);
    const benefitCount = gate.filter(isAccessGateBenefits).length;
    const signalCount = accessGateSignalCount(gate.map(plainMarkdown).join(" "));
    if (benefitCount === 0 || signalCount < 2) return;
    gate.forEach((_value, offset) => discarded.add(index + offset));
  });
  return blocks.filter((_block, index) => !discarded.has(index));
}

function removeAffiliateShoppingModules(blocks) {
  const discarded = new Set();
  blocks.forEach((block, index) => {
    if (!isAffiliateShoppingList(block)) return;
    if (index > 0 && isShortSectionLabel(blocks[index - 1])) discarded.add(index - 1);
    discarded.add(index);
  });
  return blocks.filter((_block, index) => !discarded.has(index));
}

function isAudioPlayerTimeBlock(block) {
  const text = plainMarkdown(block);
  return text.length <= 90
    && /^(?:listen|play)(?:\s*(?:now|\|))?\s*(?:\d{1,2}:)?\d{1,2}:\d{2}$/i.test(text);
}

function removeEmbeddedAudioPlayers(blocks) {
  const discarded = new Set();
  blocks.forEach((block, index) => {
    if (!isAudioPlayerTimeBlock(block)) return;
    discarded.add(index);
    const titleIndex = index - 1;
    if (titleIndex >= 0 && plainMarkdown(blocks[titleIndex]).length <= 260) {
      discarded.add(titleIndex);
      const coverIndex = titleIndex - 1;
      if (coverIndex >= 0 && /^!\[[^\]]*\]\([^)]+\)\s*$/i.test(blocks[coverIndex])) {
        discarded.add(coverIndex);
      }
    }
  });
  return blocks.filter((_block, index) => !discarded.has(index));
}

function isFollowUpQuestionLabel(block) {
  const text = plainMarkdown(block);
  return text.length <= 220
    && /\b(?:got a follow-up question|ask (?:a|your) question|questions? about this article)\b/i.test(text);
}

function isQuestionLinkList(block) {
  const items = block.split("\n").filter((line) => /^\s*[-+*]\s+/.test(line));
  return items.length >= 2 && items.every((item) => (
    markdownLinks(item).length >= 1 && /\?\s*$/.test(plainMarkdown(item))
  ));
}

function isAssistantPromptBlock(block) {
  return /^(?:how may i help you(?: today)?|show full article|ask(?: me)? anything)\??$/i.test(plainMarkdown(block));
}

function removeConversationalAssistantWidgets(blocks) {
  const discarded = new Set();
  blocks.forEach((block, index) => {
    if (isAssistantPromptBlock(block)) discarded.add(index);
    if (!isFollowUpQuestionLabel(block)) return;
    const listIndex = blocks.findIndex((candidate, candidateIndex) => (
      candidateIndex > index && candidateIndex <= index + 3 && isQuestionLinkList(candidate)
    ));
    if (listIndex < 0) return;
    for (let candidateIndex = index; candidateIndex <= listIndex; candidateIndex += 1) {
      discarded.add(candidateIndex);
    }
  });
  return blocks.filter((_block, index) => !discarded.has(index));
}

function isShortSectionLabel(block) {
  const text = plainMarkdown(block);
  return text.length > 0 && text.length <= 90 && sentenceCount(text) === 0;
}

function isTerminalCurationLabel(block) {
  const text = plainMarkdown(block);
  return text.length > 0
    && text.length <= 120
    && sentenceCount(text) === 0
    && /^(?:(?:best|more|latest|top|featured)\s+(?:of|from|in)\b|recommended\b|popular\b)/i.test(text);
}

function removeTerminalLinkedFooter(blocks) {
  const terminalStart = Math.max(0, blocks.length - 6);
  const footerIndex = blocks.findLastIndex((block, index) => (
    index >= terminalStart && isSocialOrSubscriptionBlock(block)
  ));
  if (footerIndex < 0) return blocks;
  const listIndex = blocks.findLastIndex((block, index) => (
    index >= Math.max(0, footerIndex - 3) && index < footerIndex && isLinkedListBlock(block)
  ));
  const start = listIndex >= 0
    ? (listIndex > 0 && isShortSectionLabel(blocks[listIndex - 1]) ? listIndex - 1 : listIndex)
    : (footerIndex > 0 && isTerminalCurationLabel(blocks[footerIndex - 1]) ? footerIndex - 1 : footerIndex);
  return blocks.filter((_block, index) => index < start || index > footerIndex);
}

function isAuthorMetadataHeading(block) {
  return /^#{1,6}\s+(?:about (?:the )?(?:author|writer)|author bio|writer bio|contributor bio)\s*$/i.test(block);
}

function isTerminalCallToActionBlock(block) {
  const text = plainMarkdown(block);
  return text.length <= 420
    && sentenceCount(text) <= 2
    && /\b(?:watch|listen|subscribe|sign up|download|learn more|read more|click)\s+(?:here|now|today)\b/i.test(text);
}

function isEmbeddedModuleLabel(block) {
  return isBlacklistedEmbeddedModuleLabel(plainMarkdown(block));
}

function isSubstantiveArticleBlock(block) {
  const text = plainMarkdown(block);
  return text.length >= 180 && sentenceCount(text) >= 1;
}

function trimLeadingPageChrome(blocks) {
  const firstProse = blocks.findIndex(isSubstantiveArticleBlock);
  return firstProse >= 4 ? blocks.slice(firstProse) : blocks;
}

export function focusArticleMarkdown(markdown, _query, title) {
  let blocks = normalizeMarkdownStructure(markdown).split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .filter((block) => !isUnsupportedMarkdownBlock(block));
  blocks = trimLeadingPageChrome(blocks)
    .filter((block) => !isEmbeddedModuleLabel(block));
  const aiSummary = blocks.findIndex((block) => isBlacklistedSummaryStart(plainMarkdown(block)));
  if (aiSummary >= 0) {
    const nextHeading = blocks.findIndex((block, index) => index > aiSummary && /^#{1,6}\s+/.test(block));
    blocks.splice(aiSummary, (nextHeading >= 0 ? nextHeading : blocks.length) - aiSummary);
  }
  blocks = blocks
    .filter((block) => !isPublisherNoiseBlock(block))
    .filter((block) => {
      const text = plainMarkdown(block);
      return normalizedText(text) !== normalizedText(title)
        && !/^(?:read more\b|you may also like\b|related (?:articles|stories)\b|share:?$)/i.test(text)
        && !hasBlacklistedTextFragment(text)
        && !isBlacklistedSyndicationNotice(text);
    });
  const seenBlocks = new Set();
  blocks = blocks.filter((block) => {
    const text = normalizedText(plainMarkdown(block));
    if (text.length < 24 || /!\[[^\]]*\]\([^)]+\)/.test(block)) return true;
    if (seenBlocks.has(text)) return false;
    seenBlocks.add(text);
    return true;
  });
  blocks = removeEmbeddedAccessGates(blocks);
  blocks = removeAffiliateShoppingModules(blocks);
  blocks = removeEmbeddedAudioPlayers(blocks);
  blocks = removeConversationalAssistantWidgets(blocks);
  blocks = removeTerminalLinkedFooter(blocks);
  const cardFeed = linkedCardFeedStart(blocks);
  if (cardFeed >= 0) blocks = blocks.slice(0, cardFeed);
  const relatedSection = blocks.findIndex(relatedSectionHeading);
  if (relatedSection >= 0) blocks = blocks.slice(0, relatedSection);
  const authorSection = blocks.findIndex(isAuthorMetadataHeading);
  if (authorSection >= 0) {
    const cutAt = isTerminalCallToActionBlock(blocks[authorSection - 1])
      ? authorSection - 1
      : authorSection;
    blocks = blocks.slice(0, cutAt);
  }
  const taggedSection = blocks.findIndex((block) => isBlacklistedTrailingHeading(plainMarkdown(block)));
  if (taggedSection >= 0) blocks = blocks.slice(0, taggedSection);
  const terminalNoise = blocks.findIndex((block, index) => (
    index >= blocks.length - 4 && (/^0$/i.test(plainMarkdown(block))
      || isBlacklistedTrailingHeading(plainMarkdown(block)))
  ));
  if (terminalNoise >= 0) blocks = blocks.slice(0, terminalNoise);
  const localizationKeys = blocks
    .map((block, index) => (isLocalizationKeyBlock(block) ? index : -1))
    .filter((index) => index >= 0);
  if (localizationKeys.length >= 2) blocks = blocks.slice(0, localizationKeys[0]);
  const cardHeadings = blocks
    .map((block, index) => (/^###\s+/.test(block) ? index : -1))
    .filter((index) => index >= 0);
  const brokenCardLinks = blocks.filter((block) => block === "[").length;
  if (cardHeadings.length >= 3 && brokenCardLinks >= 2) {
    blocks = blocks.slice(0, Math.max(0, cardHeadings[0] - 1));
  }
  if (isHyperlinkDirectoryArticle(blocks)) return "";
  const placeholder = blocks.findLastIndex((block, index) => (
    index >= blocks.length - 12 && isPlaceholderBlock(block)
  ));
  if (placeholder < 0) return blocks.join("\n\n");
  const tailHasProse = blocks.slice(placeholder + 1)
    .some((block) => plainMarkdown(block).length > 240 || sentenceCount(plainMarkdown(block)) >= 2);
  if (tailHasProse) return blocks.filter((block) => !isPlaceholderBlock(block)).join("\n\n");
  let cutAt = placeholder;
  for (let index = placeholder - 1; index >= Math.max(0, placeholder - 8); index -= 1) {
    const text = plainMarkdown(blocks[index]);
    const hasLink = /\[[^\]]+\]\([^)]+\)/.test(blocks[index]);
    if (text.length > 240 || (sentenceCount(text) >= 1 && !hasLink)) break;
    cutAt = index;
  }
  return blocks.slice(0, cutAt).join("\n\n");
}

function presentArticleContent(article, content) {
  const body = focusArticleMarkdown(
    removeRepeatedTitle(content.content_md, content.title),
    article.search_query,
    content.title,
  );
  const text = plainMarkdown(body);
  if (!text) return {
    ...article,
    ...content,
    text: "",
    content_md: "",
    content_status: "unavailable",
    content_error: "No readable article body found.",
  };
  if (!articleBodyMatchesQuery(text, article.search_query)) {
    return {
      ...article,
      ...content,
      text,
      content_status: "irrelevant",
      content_relevance: "query_not_in_body",
    };
  }
  return {
    ...article,
    ...content,
    text: text.slice(0, MAX_ARTICLE_TEXT),
    content_md: `# ${content.title}\n\n${body}`.slice(0, MAX_ARTICLE_MARKDOWN),
  };
}

async function responseText(response) {
  if (typeof response.arrayBuffer !== "function") return response.text();
  const bytes = Buffer.from(await response.arrayBuffer());
  return (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString("utf8");
}

export async function decodeGoogleNewsUrl(
  sourceUrl,
  fetchImpl = fetch,
  browserResolveImpl = resolveGoogleNewsUrlWithPlaywright,
) {
  const url = new URL(sourceUrl);
  const id = url.pathname.split("/").filter(Boolean).at(-1);
  if (url.hostname !== "news.google.com" || !id) return sourceUrl;

  const decoded = Buffer.from(id, "base64url");
  const prefix = Buffer.from([0x08, 0x13, 0x22]);
  const suffix = Buffer.from([0xd2, 0x01, 0x00]);
  let value = decoded.subarray(decoded.subarray(0, 3).equals(prefix) ? 3 : 0);
  if (value.subarray(-3).equals(suffix)) value = value.subarray(0, -3);
  const lengthBytes = value[0] >= 0x80 ? 2 : 1;
  const embeddedUrl = value.subarray(lengthBytes, lengthBytes + (value[0] & 0x7f)).toString();
  if (/^https?:\/\//.test(embeddedUrl)) return embeddedUrl;

  try {
    const pageResponse = await fetchImpl(`https://news.google.com/articles/${id}?hl=en-AU&gl=AU&ceid=AU:en`, {
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        Cookie: "CONSENT=PENDING+987",
        "User-Agent": BROWSER_USER_AGENT,
      },
      signal: AbortSignal.timeout(GOOGLE_NEWS_TIMEOUT_MS),
    });
    if (!pageResponse.ok) throw new Error(`Google News URL parameters failed (${pageResponse.status}).`);
    const page = await responseText(pageResponse);
    const signature = page.match(/data-n-a-sg="([^"]+)"/)?.[1];
    const timestamp = page.match(/data-n-a-ts="([^"]+)"/)?.[1];
    if (!signature || !timestamp) throw new Error("Google News URL parameters were missing.");
    const cookies = [
      "CONSENT=PENDING+987",
      ...(pageResponse.headers.getSetCookie?.() ?? []).map((cookie) => cookie.split(";", 1)[0]),
    ].join("; ");
    const inner = [
      "garturlreq",
      [["X", "X", ["X", "X"], null, null, 1, 1, "US:en", null, 1, null, null, null, null, null, 0, 1], "X", "X", 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0],
      id,
      Number(timestamp),
      signature,
    ];
    const request = [[["Fbv4je", JSON.stringify(inner)]]];
    const response = await fetchImpl("https://news.google.com/_/DotsSplashUi/data/batchexecute", {
      method: "POST",
      headers: {
        Accept: "*/*",
        "Accept-Language": "en-US,en;q=0.9",
        "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
        Cookie: cookies,
        Origin: "https://news.google.com",
        Referer: "https://news.google.com/",
        "User-Agent": BROWSER_USER_AGENT,
        "X-Same-Domain": "1",
      },
      body: `f.req=${encodeURIComponent(JSON.stringify(request))}`,
      signal: AbortSignal.timeout(GOOGLE_NEWS_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Google News URL decode failed (${response.status}).`);
    const body = await responseText(response);
    const line = body.split("\n").find((candidate) => candidate.startsWith("[["));
    if (!line) throw new Error("Google News URL decode returned no result.");
    const payload = JSON.parse(line)?.[0]?.[2];
    const result = typeof payload === "string" ? JSON.parse(payload) : null;
    if (!/^https?:\/\//.test(result?.[1] ?? "")) throw new Error("Google News URL decode returned no publisher URL.");
    return result[1];
  } catch (httpError) {
    try {
      return (await browserResolveImpl(sourceUrl)).url;
    } catch (browserError) {
      throw new Error(
        `${httpError instanceof Error ? httpError.message : String(httpError)} Playwright fallback failed: ${browserError instanceof Error ? browserError.message : String(browserError)}`,
      );
    }
  }
}

function privateAddress(address) {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  const normalized = address.toLowerCase();
  return normalized === "::1" || normalized === "::" || normalized.startsWith("fc")
    || normalized.startsWith("fd") || normalized.startsWith("fe80:");
}

async function assertPublicUrl(rawUrl, lookupImpl) {
  const url = new URL(rawUrl);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Article URL must use public HTTP or HTTPS.");
  }
  if (url.hostname === "localhost" || url.hostname.endsWith(".local")) {
    throw new Error("Private article URL rejected.");
  }
  const addresses = isIP(url.hostname)
    ? [{ address: url.hostname, family: isIP(url.hostname) }]
    : await lookupImpl(url.hostname, { all: true });
  if (!addresses.length || addresses.some(({ address }) => privateAddress(address))) {
    throw new Error("Private article URL rejected.");
  }
  return url;
}

export async function fetchPublisherPage(rawUrl, fetchImpl = fetch, lookupImpl = lookup) {
  let url = await assertPublicUrl(rawUrl, lookupImpl);
  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    const response = await fetchImpl(url, {
      redirect: "manual",
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache",
        "User-Agent": BROWSER_USER_AGENT,
      },
      signal: AbortSignal.timeout(PUBLISHER_TIMEOUT_MS),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirectCount === MAX_REDIRECTS) throw new Error("Publisher page redirected too many times.");
      url = await assertPublicUrl(new URL(location, url).href, lookupImpl);
      continue;
    }
    if (!response.ok) throw new Error(`Publisher page request failed (${response.status}).`);
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      throw new Error("Publisher response was not an HTML page.");
    }
    const html = await responseText(response);
    if (html.length > MAX_ARTICLE_HTML) throw new Error("Publisher page is too large.");
    return { html, url: url.href };
  }
  throw new Error("Publisher page redirected too many times.");
}

export async function extractReadableArticle(html, url, query = "") {
  const document = new JSDOM(html, { url }).window.document;
  removeNonArticleContainers(document);
  const { contentSelector, headingTitle } = markArticleRoot(document, query);
  const metadataImage = [
    'meta[property="og:image"]',
    'meta[name="twitter:image"]',
    'meta[property="twitter:image"]',
    'meta[itemprop="image"]',
  ].map((selector) => document.querySelector(selector)?.getAttribute("content"))
    .find(Boolean);
  const article = await Defuddle(document, url, {
    contentSelector,
    separateMarkdown: true,
    useAsync: false,
  });
  const title = headingTitle || article.title?.trim();
  const body = removeRepeatedTitle(
    article.contentMarkdown?.replace(/\n{3,}/g, "\n\n").trim() ?? "",
    title,
  );
  const contentDocument = new JSDOM(article.content ?? "", { url }).window.document;
  const text = contentDocument.body.textContent
    .replace(/\s+/g, " ")
    .trim();
  if (!text || !body) throw new Error("No readable article body found.");
  if (!title || /^(?:subscribe to unlock|sign in to (?:continue|read)|create an account to (?:continue|read))/i.test(text)) {
    throw new Error("No readable article body found.");
  }
  let image_url;
  let image_width;
  let image_height;
  try {
    const imageRoot = contentSelector ? document.querySelector(contentSelector) : contentDocument;
    const metadataMatches = [...document.querySelectorAll("img[src]")]
      .filter((image) => sameImageSource(image.getAttribute("src"), metadataImage, url));
    const hiddenMetadataImage = metadataMatches.length > 0 && metadataMatches.every(isHiddenImage);
    const contentImage = [...imageRoot?.querySelectorAll("img[src]") ?? []]
      .filter((image) => isArticleImage(image) && isLeadImageResolution(image))
      .reduce((best, image) => !best
        || articleImageScore(image, metadataImage, url) > articleImageScore(best, metadataImage, url)
        ? image : best, null);
    const imageSource = contentImage?.getAttribute("src")
      || [metadataImage, article.image].find((candidate) => !isRejectedLeadImageSource(candidate)
        && !(hiddenMetadataImage && sameImageSource(candidate, metadataImage, url)));
    if (imageSource) {
      const candidate = new URL(imageSource, url);
      if (["http:", "https:"].includes(candidate.protocol)) {
        image_url = candidate.href;
        const width = contentImage
          ? imageDimension(contentImage, "width")
          : sourceDimension(imageSource, "width");
        const height = contentImage
          ? imageDimension(contentImage, "height")
          : sourceDimension(imageSource, "height");
        if (Number.isFinite(width) && width > 0) image_width = width;
        if (Number.isFinite(height) && height > 0) image_height = height;
      }
    }
  } catch {
    // A missing or malformed social image is optional article metadata.
  }
  return {
    title,
    text: text.slice(0, MAX_ARTICLE_TEXT),
    content_md: `# ${title}\n\n${body}`.slice(0, MAX_ARTICLE_MARKDOWN),
    image_url,
    image_width,
    image_height,
    content_parser: "defuddle",
  };
}

async function mapConcurrent(items, worker) {
  let next = 0;
  const results = Array(items.length);
  await Promise.all(Array.from({ length: Math.min(ARTICLE_CONCURRENCY, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index]);
    }
  }));
  return results;
}

function articleSourceUrl(article) {
  return article?.rss_url ?? article?.resolved_url ?? article?.full_text_url ?? null;
}

function articleCachePath(projectRoot, sourceUrl) {
  return resolve(
    projectRoot,
    ".debug/article-cache",
    `${createHash("sha256").update(sourceUrl).digest("hex")}.json`,
  );
}

async function readArticleCache(projectRoot, sourceUrl) {
  return readFile(articleCachePath(projectRoot, sourceUrl), "utf8").then(JSON.parse, () => null);
}

async function writeJsonCacheBestEffort(cachePath, value, label) {
  try {
    await mkdir(dirname(cachePath), { recursive: true });
    await writeFile(cachePath, `${JSON.stringify(value)}\n`, "utf8");
  } catch (error) {
    console.warn(
      `[cache] ${label} was not saved: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function isUsableArticleCache(cached) {
  return cached?.content_status === "ok"
    && cached.content_cache_version === CONTENT_CACHE_VERSION
    && !isRejectedLeadImageSource(cached.image_url);
}

const PREVIEW_TEXT_LENGTH = 600;

/**
 * Return a lightweight preview of the article from the disk cache, or null
 * when the cache has nothing usable. Reads only; never touches the network.
 *
 * The preview carries what the edition needs to compose at once (cover,
 * status, an opening excerpt) but not the full body, so a search response
 * stays small. A `preview` status tells the client the full text still has
 * to be requested, which then resolves from the same cache.
 */
export async function readCachedArticlePreview(article, { projectRoot = process.cwd() } = {}) {
  const sourceUrl = articleSourceUrl(article);
  if (!sourceUrl) return null;
  const cached = await readArticleCache(projectRoot, sourceUrl);
  if (!isUsableArticleCache(cached)) return null;
  const presented = presentArticleContent(article, { ...cached, content_cache_hit: true });
  if (presented.content_status !== "ok") return presented;
  const {
    content_md: _markdown,
    ...preview
  } = presented;
  return {
    ...preview,
    text: presented.text.slice(0, PREVIEW_TEXT_LENGTH),
    content_status: "preview",
  };
}

export async function enrichArticlesWithContent(
  articles,
  {
    projectRoot = process.cwd(),
    fetchImpl = fetch,
    lookupImpl = lookup,
    browserFetchImpl = fetchPublisherPageWithCrawlee,
  } = {},
) {
  const urlCacheDirectory = resolve(projectRoot, ".debug/url-cache");
  return mapConcurrent(articles, async (article) => {
    const sourceUrl = articleSourceUrl(article);
    if (!sourceUrl) {
      return { ...article, content_status: "unavailable", content_error: "Article URL was missing." };
    }
    const cachePath = articleCachePath(projectRoot, sourceUrl);
    const cached = await readArticleCache(projectRoot, sourceUrl);
    if (isUsableArticleCache(cached)) {
      return presentArticleContent(article, { ...cached, content_cache_hit: true });
    }

    let resolvedUrl = article.resolved_url ?? cached?.resolved_url;
    try {
      const sourceIsGoogleNews = new URL(sourceUrl).hostname === "news.google.com";
      const fullTextIsPublisher = article.full_text_url
        && new URL(article.full_text_url).hostname !== "news.google.com";
      resolvedUrl ??= fullTextIsPublisher ? article.full_text_url : null;
      if (!resolvedUrl && sourceIsGoogleNews) {
        const urlCachePath = resolve(
          urlCacheDirectory,
          `${createHash("sha256").update(sourceUrl).digest("hex")}.json`,
        );
        const cachedUrl = await readFile(urlCachePath, "utf8").then(JSON.parse, () => null);
        if (cachedUrl?.url_cache_version === URL_CACHE_VERSION
          && /^https?:\/\//.test(cachedUrl.resolved_url ?? "")) {
          resolvedUrl = cachedUrl.resolved_url;
        } else {
          resolvedUrl = await decodeGoogleNewsUrl(sourceUrl, fetchImpl);
          await writeJsonCacheBestEffort(urlCachePath, {
            rss_url: sourceUrl,
            resolved_url: resolvedUrl,
            url_cache_version: URL_CACHE_VERSION,
          }, "Resolved URL cache");
        }
      }
      resolvedUrl ??= sourceUrl;
      let page;
      let extracted;
      try {
        page = await fetchPublisherPage(resolvedUrl, fetchImpl, lookupImpl);
        extracted = await extractReadableArticle(page.html, page.url, article.search_query);
      } catch (directError) {
        await assertPublicUrl(resolvedUrl, lookupImpl);
        try {
          page = await browserFetchImpl(resolvedUrl, {
            validateUrl: async (candidate) => { await assertPublicUrl(candidate, lookupImpl); },
          });
          if (page.html.length > MAX_BROWSER_ARTICLE_HTML) throw new Error("Publisher page is too large.");
          await assertPublicUrl(page.url, lookupImpl);
          extracted = await extractReadableArticle(page.html, page.url, article.search_query);
        } catch (browserError) {
          throw new Error(
            `${directError instanceof Error ? directError.message : String(directError)} Crawlee fallback failed: ${browserError instanceof Error ? browserError.message : String(browserError)}`,
          );
        }
      }
      const content = {
        rss_url: article.rss_url,
        full_text_url: page.url,
        resolved_url: resolvedUrl,
        content_status: "ok",
        content_cache_hit: false,
        content_cache_version: CONTENT_CACHE_VERSION,
        ...extracted,
      };
      await writeJsonCacheBestEffort(cachePath, content, "Article content cache");
      return presentArticleContent(article, content);
    } catch (error) {
      return {
        ...article,
        resolved_url: resolvedUrl,
        content_status: "unavailable",
        content_error: error instanceof Error ? error.message : String(error),
      };
    }
  });
}

export async function fetchArticleContent(article, options) {
  const [result] = await enrichArticlesWithContent([article], options);
  return result;
}
