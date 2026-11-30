// Postel's law: accept whatever a person pastes into the topic field, and send
// the provider one clean, predictable keyword string.
export const MAX_SEARCH_QUERY_LENGTH = 120;

const SMART_QUOTES = /[‘’‚‛“”„‟«»]/g;
const WRAPPING_QUOTES = /^["'`]+([\s\S]*?)["'`]+$/;
const EDGE_PUNCTUATION = /^[\s\-–—_.,;:!?]+|[\s\-–—_.,;:!?]+$/g;

// Quotes and stray punctuation can nest ("energy policy". ), so peel one layer at
// a time until the value stops changing.
function stripEdges(value) {
  let current = value;
  for (let pass = 0; pass < 4; pass += 1) {
    const next = (WRAPPING_QUOTES.exec(current)?.[1] ?? current)
      .replace(EDGE_PUNCTUATION, "");
    if (next === current) return current;
    current = next;
  }
  return current;
}

export function normalizeSearchQuery(value) {
  const text = String(value ?? "")
    .replace(SMART_QUOTES, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  const cleaned = stripEdges(text).trim();
  if (cleaned.length <= MAX_SEARCH_QUERY_LENGTH) return cleaned;
  const truncated = cleaned.slice(0, MAX_SEARCH_QUERY_LENGTH);
  const lastSpace = truncated.lastIndexOf(" ");
  return (lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated).trim();
}

// Returns the message to show inline, or null when the input is usable.
export function searchQueryProblem(value) {
  const normalized = normalizeSearchQuery(value);
  if (!normalized) return "Enter a person, organisation, or topic to follow.";
  if (normalized.length < 2) return "Use at least two characters so the search returns coverage.";
  return null;
}
