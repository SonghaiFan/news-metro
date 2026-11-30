import { assignEditorialArt } from "@/lib/articles/articleImage.js";

const COMMON_WORDS = new Set([
  "about", "after", "against", "also", "and", "are", "been", "before", "being",
  "but", "for", "from", "has", "have", "into", "its", "more", "new", "not", "over",
  "says", "than", "that", "the", "their", "this", "through", "under", "was", "were",
  "what", "when", "where", "which", "while", "who", "will", "with", "would",
]);

const ROLE_PATTERN = [
  "lead",
  "secondary",
  "column",
  "column",
  "column",
  "feature",
  "feature",
  "column",
  "column",
  "column",
  "brief",
  "brief",
  "brief",
  "brief",
];

function timestampOf(article) {
  const timestamp = Date.parse(article?.timestamp ?? "");
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function normalizeVector(vector) {
  if (!Array.isArray(vector) || vector.length < 2) return null;
  const values = vector.map(Number);
  if (values.some((value) => !Number.isFinite(value))) return null;
  const magnitude = Math.hypot(...values);
  return magnitude ? values.map((value) => value / magnitude) : null;
}

function tokensOf(article) {
  const value = `${article?.title ?? ""} ${article?.embeddingText ?? ""}`.toLowerCase();
  return new Set((value.match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((token) => token.length > 2 && !COMMON_WORDS.has(token)));
}

function tokenSimilarity(first, second) {
  if (!first.size || !second.size) return 0;
  let intersection = 0;
  first.forEach((token) => {
    if (second.has(token)) intersection += 1;
  });
  return intersection / (first.size + second.size - intersection);
}

function cosineSimilarity(first, second) {
  if (!first || !second || first.length !== second.length) return null;
  let similarity = 0;
  for (let index = 0; index < first.length; index += 1) similarity += first[index] * second[index];
  return Math.max(0, Math.min(1, (similarity + 1) / 2));
}

function buildProfiles(articles) {
  const rawTokens = articles.map(tokensOf);
  const documentFrequency = new Map();
  rawTokens.forEach((tokens) => tokens.forEach((token) => {
    documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
  }));
  const frequentThreshold = Math.max(4, Math.ceil(articles.length * 0.55));

  return articles.map((article, sourceIndex) => ({
    article,
    sourceIndex,
    vector: normalizeVector(article.editorialVector),
    tokens: new Set([...rawTokens[sourceIndex]].filter((token) =>
      (documentFrequency.get(token) ?? 0) < frequentThreshold)),
  }));
}

function similarity(first, second) {
  const vectorScore = cosineSimilarity(first.vector, second.vector);
  if (vectorScore !== null) return vectorScore;

  const firstY = Number(first.article.semanticY);
  const secondY = Number(second.article.semanticY);
  const axisScore = Number.isFinite(firstY) && Number.isFinite(secondY)
    ? Math.max(0, 1 - Math.abs(firstY - secondY) / 2)
    : 0;
  return tokenSimilarity(first.tokens, second.tokens) * 0.72 + axisScore * 0.28;
}

function leadScore(profile, articleCount) {
  if (profile.article.content_status === "unavailable") return -1;
  const wordCount = String(profile.article.title ?? "").trim().split(/\s+/).filter(Boolean).length;
  const headlineFit = wordCount >= 6 && wordCount <= 18 ? 1 : wordCount >= 4 && wordCount <= 24 ? 0.65 : 0.25;
  const sourceDepth = profile.article.content_status === "ok"
    || profile.article.rss_url || profile.article.resolved_url || profile.article.full_text_url ? 1 : 0;
  const freshness = 1 - profile.recencyIndex / Math.max(1, articleCount - 1);
  return freshness * 0.68 + headlineFit * 0.2 + sourceDepth * 0.12;
}

function chooseLead(profiles) {
  const candidates = profiles.slice(0, Math.min(8, profiles.length));
  return candidates.reduce((best, candidate) => {
    const score = leadScore(candidate, profiles.length);
    const bestScore = leadScore(best, profiles.length);
    return score > bestScore || (score === bestScore && candidate.sourceIndex < best.sourceIndex)
      ? candidate
      : best;
  });
}

export function editorialRole(index) {
  if (index < ROLE_PATTERN.length) return ROLE_PATTERN[index];
  return ROLE_PATTERN[5 + ((index - 5) % (ROLE_PATTERN.length - 5))];
}

export function assignEditorialRoles(entries) {
  let readableIndex = 0;
  return entries.map((entry) => ({
    ...entry,
    role: entry.article.content_status === "unavailable"
      ? "unavailable"
      : editorialRole(readableIndex++),
  }));
}

/**
 * Row templates. Every template fills the 12-column grid exactly, so the
 * edition never leaves a hole. The number of stories left decides which
 * template closes the page: a lone story becomes one wide row, a pair
 * becomes two half-width columns, four become a strip of briefs.
 */
export function rowSizes(count) {
  const sizes = [];
  let remaining = Math.max(0, Math.floor(count));
  // Body rhythm: two rows of three columns, then a strip of four briefs.
  const rhythm = [3, 3, 4];
  while (remaining > 0) {
    if (remaining <= 4 && remaining !== 3) {
      sizes.push(remaining);
      break;
    }
    let size = rhythm[sizes.length % rhythm.length];
    // Never strand a single story; trade a column row for a brief strip
    // (or back) so the closing row still has at least two stories.
    if (remaining - size === 1) size = size === 3 ? 4 : 3;
    if (size > remaining) size = remaining;
    sizes.push(size);
    remaining -= size;
  }
  return sizes;
}

function isUnavailable(entry) {
  return entry.role === "unavailable" || entry.article?.content_status === "unavailable";
}

const BODY_ROW = {
  1: { role: "wide", span: 12, art: "none" },
  2: { role: "column", span: 6, art: "cover" },
  3: { role: "column", span: 4, art: "cover" },
  4: { role: "brief", span: 3, art: "thumb" },
};

function artFor(quality, wanted) {
  return wanted === "none" || !quality ? "none" : wanted;
}

/**
 * Compose the edition from an ordered list of stories.
 *
 * The visual weight only ever decreases down the page: one opening spread
 * (lead + companion), at most one row of two illustrated features, then
 * columns and briefs. Stories are taken in order; the only reordering is
 * pulling illustrated stories forward into the feature row, and only from
 * within the same relation group so grouped coverage stays contiguous.
 *
 * Stories without readable content never enter the grid. They are appended
 * as `unavailable` rows for a compact "elsewhere" list, or kept in sequence
 * when `elsewhere` is false (the narrow feed beside the map).
 */
export function createMagazineLayout(entries, { elsewhere = true, artQuality = null } = {}) {
  if (!Array.isArray(entries) || !entries.length) return [];
  const quality = artQuality ?? assignEditorialArt(entries.map(({ article }) => article));
  const qualityOf = (entry) => quality.get(entry.article?.id) ?? null;

  if (!elsewhere) {
    return entries.map((entry, index) => ({
      ...entry,
      role: isUnavailable(entry) ? "unavailable" : entry.role ?? "column",
      span: 12,
      row: index,
      rowEnd: true,
      art: isUnavailable(entry) ? "none" : artFor(qualityOf(entry), "thumb"),
    }));
  }

  const queue = entries.filter((entry) => !isUnavailable(entry));
  const blocked = entries.filter(isUnavailable);
  const packed = [];
  let row = 0;
  const appendRow = (items) => {
    items.forEach((item, index) => packed.push({ ...item, row, rowEnd: index === items.length - 1 }));
    row += 1;
  };
  const place = (entry, role, span, wantedArt) => ({
    ...entry,
    role,
    span,
    art: artFor(qualityOf(entry), wantedArt),
  });

  if (queue.length >= 2) {
    // The lead is an editorial choice and keeps its place. When it has no
    // photograph, the companion slot looks for one nearby so the opening
    // spread still carries a picture, as a text lead beside a photo does.
    const lead = queue.shift();
    const group = lead.relationGroup ?? null;
    const companion = (qualityOf(lead) ? null : queue.slice(0, 6)
      .find((entry) => (entry.relationGroup ?? null) === group && qualityOf(entry))) ?? queue[0];
    queue.splice(queue.indexOf(companion), 1);
    appendRow([
      place(lead, "lead", 8, "hero"),
      place(companion, "secondary", 4, "cover"),
    ]);
  } else if (queue.length === 1) {
    appendRow([place(queue.shift(), "lead", 12, "hero")]);
  }

  // Feature row: two illustrated stories pulled from the head of the queue,
  // never leaving exactly one story behind for the body.
  if (queue.length >= 2 && queue.length !== 3) {
    const group = queue[0].relationGroup ?? null;
    const window = queue.slice(0, 6).filter((entry) => (entry.relationGroup ?? null) === group);
    const illustrated = window.filter((entry) => qualityOf(entry)).slice(0, 2);
    const picks = illustrated.length === 2 ? illustrated : queue.slice(0, 2);
    picks.forEach((pick) => queue.splice(queue.indexOf(pick), 1));
    appendRow(picks.map((pick) => place(pick, "feature", 6, "cover")));
  }

  // Body rows read evenly when their stories carry the same art, so each row
  // is drawn from a short window of the head group: all covered, or none.
  const takeRow = (size) => {
    const group = queue[0].relationGroup ?? null;
    const window = queue.slice(0, 6).filter((entry) => (entry.relationGroup ?? null) === group);
    const covered = window.filter((entry) => qualityOf(entry));
    const plain = window.filter((entry) => !qualityOf(entry));
    const picks = covered.length >= size && (qualityOf(queue[0]) || plain.length < size)
      ? covered.slice(0, size)
      : plain.length >= size
        ? plain.slice(0, size)
        : queue.slice(0, size);
    picks.forEach((pick) => queue.splice(queue.indexOf(pick), 1));
    return picks;
  };
  rowSizes(queue.length).forEach((size) => {
    const shape = BODY_ROW[size];
    appendRow(takeRow(size).map((entry) => place(entry, shape.role, shape.span, shape.art)));
  });

  // Source-only stories close the edition as a headline strip, three to a
  // row like a newspaper's news-in-brief column.
  for (let index = 0; index < blocked.length; index += 3) {
    const strip = blocked.slice(index, index + 3);
    const span = strip.length === 3 ? 4 : strip.length === 2 ? 6 : 12;
    appendRow(strip.map((entry) => ({ ...entry, role: "unavailable", span, art: "none" })));
  }
  return packed;
}

export function createEditorialLayout(articles) {
  if (!Array.isArray(articles) || !articles.length) return [];

  const sorted = [...articles]
    .sort((first, second) => timestampOf(second) - timestampOf(first)
      || String(first.id ?? "").localeCompare(String(second.id ?? "")));
  const sourceIndexById = new Map(articles.map((article, index) => [article.id, index]));
  const profiles = buildProfiles(sorted).map((profile) => ({
    ...profile,
    recencyIndex: profile.sourceIndex,
    sourceIndex: sourceIndexById.get(profile.article.id) ?? profile.sourceIndex,
  }));
  const lead = chooseLead(profiles);
  const remaining = profiles.filter((profile) => profile !== lead);
  const ordered = [lead];

  while (remaining.length) {
    const previous = ordered.at(-1);
    const candidateCount = Math.min(8, remaining.length);
    let bestIndex = 0;
    let bestCost = Number.POSITIVE_INFINITY;

    for (let index = 0; index < candidateCount; index += 1) {
      const candidate = remaining[index];
      const recencyCost = index / Math.max(1, candidateCount - 1);
      const publisherCost = candidate.article.publisher
        && candidate.article.publisher === previous.article.publisher ? 1 : 0;
      const cost = recencyCost * 0.42
        + similarity(previous, candidate) * 0.43
        + publisherCost * 0.15;
      if (cost < bestCost) {
        bestCost = cost;
        bestIndex = index;
      }
    }
    ordered.push(remaining.splice(bestIndex, 1)[0]);
  }

  return assignEditorialRoles(ordered.map((profile) => ({
    article: profile.article,
    sourceIndex: profile.sourceIndex,
  })));
}
