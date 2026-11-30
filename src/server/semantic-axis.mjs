function dot(first, second) { return first.reduce((sum, value, index) => sum + value * second[index], 0); }
function magnitude(vector) { return Math.hypot(...vector); }
function similarity(first, second) { const denominator = magnitude(first) * magnitude(second); return denominator ? dot(first, second) / denominator : 0; }

export function projectAgainstAnchors(articleEmbeddings, lowerEmbedding, upperEmbedding) {
  if (!lowerEmbedding && !upperEmbedding) {
    throw new Error("At least one semantic axis anchor is required.");
  }
  const positions = articleEmbeddings.map((embedding) => {
    const lowerSimilarity = lowerEmbedding
      ? similarity(embedding, lowerEmbedding)
      : 0;
    const upperSimilarity = upperEmbedding
      ? similarity(embedding, upperEmbedding)
      : 0;
    const axisScore = lowerEmbedding && upperEmbedding
      ? (upperSimilarity - lowerSimilarity) / 2
      : upperEmbedding
        ? upperSimilarity
        : -lowerSimilarity;
    return { axisScore, lowerSimilarity, upperSimilarity };
  });
  const scale = Math.max(...positions.map((position) => Math.abs(position.axisScore)), 0);
  return positions.map((position) => ({
    semanticY: Number((scale ? position.axisScore / scale : 0).toFixed(4)),
    axisScore: Number(position.axisScore.toFixed(4)),
    lowerSimilarity: Number(position.lowerSimilarity.toFixed(4)),
    upperSimilarity: Number(position.upperSimilarity.toFixed(4)),
  }));
}

export async function createEmbeddings(input, fetchImpl = fetch) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is required to position articles on a semantic axis.");
  const response = await fetchImpl("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Accept-Encoding": "identity" },
    body: JSON.stringify({ model: "text-embedding-3-small", input }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error?.message ?? `OpenAI embeddings request failed with status ${response.status}.`);
  const vectors = (payload.data ?? []).sort((first, second) => first.index - second.index).map((item) => item.embedding);
  if (vectors.length !== input.length || vectors.some((vector) => !Array.isArray(vector))) throw new Error("OpenAI returned incomplete embeddings.");
  return vectors;
}
