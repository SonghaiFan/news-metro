const TRAILING_CONNECTORS = new Set([
  "a",
  "an",
  "and",
  "at",
  "by",
  "for",
  "from",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
]);

function normalizedWord(word) {
  return word.toLocaleLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function limitMajorStationLabel(value, maxWords = 6) {
  const text = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!text) return "";
  const words = text.split(" ");
  if (words.length <= maxWords) return text;

  const visible = words.slice(0, maxWords);
  while (
    visible.length > 4
    && TRAILING_CONNECTORS.has(normalizedWord(visible.at(-1)))
  ) {
    visible.pop();
  }
  return `${visible.join(" ")}…`;
}
