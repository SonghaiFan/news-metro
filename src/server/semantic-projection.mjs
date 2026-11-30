const stopWords = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "is", "it", "of", "on", "or", "that", "the", "to", "was", "were", "with",
]);

function firstTwoSentences(text) {
  const sentences = String(text ?? "").match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [];
  return sentences.slice(0, 2).join(" ").replace(/\s+/g, " ").trim();
}

function tokens(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? [])
    .filter((token) => token.length > 2 && !stopWords.has(token));
}

function normalize(vector) {
  const length = Math.hypot(...vector);
  return length ? vector.map((value) => value / length) : vector;
}

export function projectArticlesByText(articles) {
  const documents = articles.map((article) => ({
    article,
    embeddingText: `${article.title}. ${firstTwoSentences(article.text)}`.trim(),
  }));
  const documentTokens = documents.map((document) => tokens(document.embeddingText));
  const documentFrequency = new Map();
  documentTokens.forEach((document) => new Set(document).forEach((token) =>
    documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1)));
  const vocabulary = [...documentFrequency.keys()].sort();
  const termIndex = new Map(vocabulary.map((term, index) => [term, index]));
  const totalDocuments = Math.max(documents.length, 1);
  const vectors = documentTokens.map((document) => {
    const counts = new Map();
    document.forEach((token) => counts.set(token, (counts.get(token) ?? 0) + 1));
    const vector = Array(vocabulary.length).fill(0);
    counts.forEach((count, token) => {
      const index = termIndex.get(token);
      vector[index] = count * Math.log((1 + totalDocuments) / (1 + documentFrequency.get(token))) + 1;
    });
    return normalize(vector);
  });
  const means = Array(vocabulary.length).fill(0);
  vectors.forEach((vector) => vector.forEach((value, index) => { means[index] += value / totalDocuments; }));
  const centered = vectors.map((vector) => vector.map((value, index) => value - means[index]));
  let axis = normalize(vocabulary.map((_, index) => (index % 2 ? -1 : 1)));
  for (let iteration = 0; iteration < 20; iteration += 1) {
    const next = Array(vocabulary.length).fill(0);
    centered.forEach((vector) => {
      const score = vector.reduce((sum, value, index) => sum + value * axis[index], 0);
      vector.forEach((value, index) => { next[index] += score * value; });
    });
    const normalized = normalize(next);
    if (!normalized.some(Boolean)) break;
    axis = normalized;
  }
  const scores = centered.map((vector) => vector.reduce((sum, value, index) => sum + value * axis[index], 0));
  const scale = Math.max(...scores.map((score) => Math.abs(score)), 0);
  return documents.map((document, index) => ({
    ...document.article,
    embeddingText: document.embeddingText,
    semanticY: scale ? Number((scores[index] / scale).toFixed(4)) : 0,
  }));
}
