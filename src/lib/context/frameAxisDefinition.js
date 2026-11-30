export const DEFAULT_FRAME_AXIS = Object.freeze({
  upper: "",
  lower: "",
});

export const FRAME_AXIS_MAX_LENGTH = 200;

export function normalizeFrameAxis(axis = {}) {
  axis ||= {};
  return {
    upper: String(axis.upper ?? "").trim(),
    lower: String(axis.lower ?? "").trim(),
  };
}

export function frameAxisProblem(axis) {
  const normalized = normalizeFrameAxis(axis);
  if (!normalized.upper && !normalized.lower) return null;
  if (!normalized.upper || !normalized.lower) return "Name both ends of the meaning axis.";
  if (normalized.upper.length > FRAME_AXIS_MAX_LENGTH
    || normalized.lower.length > FRAME_AXIS_MAX_LENGTH) {
    return `Each meaning must be ${FRAME_AXIS_MAX_LENGTH} characters or fewer.`;
  }
  if (normalized.upper.localeCompare(normalized.lower, undefined, { sensitivity: "base" }) === 0) {
    return "The two ends need different meanings.";
  }
  return null;
}

export function sameFrameAxis(first, second) {
  if (!first || !second) return false;
  const normalizedFirst = normalizeFrameAxis(first);
  const normalizedSecond = normalizeFrameAxis(second);
  return normalizedFirst.upper === normalizedSecond.upper
    && normalizedFirst.lower === normalizedSecond.lower;
}

export function frameAxisIsEmpty(axis) {
  const normalized = normalizeFrameAxis(axis);
  return !normalized.upper && !normalized.lower;
}

export function frameAxisValueFromArticle(article) {
  return String(article?.title ?? article?.embeddingText ?? "")
    .trim()
    .slice(0, FRAME_AXIS_MAX_LENGTH);
}
