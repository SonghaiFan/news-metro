const FALLBACK_SENTENCE_PATTERN = /[^.!?。！？]+(?:[.!?。！？]+|$)/gu;

function plainText(value) {
  return String(value ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*(?:Original (?:article|author|source)|Source):.*$/gim, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[`*_~>|]/g, " ")
    .replace(/&nbsp;|\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function removeRepeatedFurniture(value, article) {
  let cleaned = value;
  const title = plainText(article?.title);
  const publisher = plainText(article?.publisher);
  const lower = () => cleaned.toLocaleLowerCase();

  if (title && lower().startsWith(title.toLocaleLowerCase())) {
    cleaned = cleaned.slice(title.length).replace(/^[\s|:;,.!?…。！？—–-]+/u, "").trim();
  }
  if (publisher && lower().endsWith(publisher.toLocaleLowerCase())) {
    cleaned = cleaned.slice(0, -publisher.length).trimEnd().replace(/[\s|:—–-]+$/u, "").trim();
  }
  if (!cleaned || cleaned.toLocaleLowerCase() === publisher.toLocaleLowerCase()) return "";
  return cleaned;
}

function sentences(value) {
  if (typeof Intl?.Segmenter === "function") {
    return [...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(value)]
      .map(({ segment }) => segment.trim())
      .filter(Boolean);
  }
  return value.match(FALLBACK_SENTENCE_PATTERN)?.map((sentence) => sentence.trim()) ?? [value];
}

function truncateAtWord(value, maxChars) {
  if (value.length <= maxChars) return value;
  const candidate = value.slice(0, maxChars + 1);
  const boundary = candidate.lastIndexOf(" ");
  const end = boundary > maxChars * 0.72 ? boundary : maxChars;
  return `${candidate.slice(0, end).replace(/[\s,;:—–-]+$/u, "")}…`;
}

export function articleExcerpt(article, { maxSentences = 2, maxChars = 320 } = {}) {
  const source = article?.content_status === "ok"
    ? article.text || article.content_md
    : article?.text || article?.embeddingText;
  const cleaned = removeRepeatedFurniture(plainText(source), article);
  if (!cleaned) return "";

  const selected = sentences(cleaned).slice(0, Math.max(1, maxSentences)).join(" ");
  return truncateAtWord(selected, maxChars);
}
