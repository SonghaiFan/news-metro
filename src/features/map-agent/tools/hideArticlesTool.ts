import type { FunctionToolDefinition, HideArticleRequest, HideArticlesResult, MapAgentContext } from "@/features/map-agent/types.ts";

const REASONS = ["off_topic", "duplicate", "too_thin"] as const;

export const HIDE_ARTICLES_TOOL: FunctionToolDefinition = Object.freeze({
  type: "function",
  name: "hide_articles",
  description: "Hide articles that would weaken the story: off topic, repeating another visible article, or too thin (almost no text). Each hide is checked against the text and may be refused. A wrong or generic title is not a reason when the body is real reporting. Different outlets reporting one event are not duplicates unless their text repeats. The reader sees every hidden article and can restore it. Never hide an article because you disagree with its viewpoint.",
  parameters: {
    type: "object",
    properties: {
      articles: {
        type: "array", minItems: 1, maxItems: 20,
        items: {
          type: "object",
          properties: {
            articleId: { type: "string" },
            reason: { type: "string", enum: [...REASONS] },
            duplicateOf: { type: "string", description: "For duplicate: the ID of the article it repeats. Otherwise an empty string." },
            explanation: { type: "string", description: "One short sentence for the reader naming what in this article justifies hiding it." },
          },
          required: ["articleId", "reason", "duplicateOf", "explanation"],
          additionalProperties: false,
        },
      },
    },
    required: ["articles"],
    additionalProperties: false,
  },
  strict: true,
});

function readRequest(value: unknown): HideArticleRequest {
  const articleId = value && typeof value === "object" ? Reflect.get(value, "articleId") : undefined;
  const reason = value && typeof value === "object" ? Reflect.get(value, "reason") : undefined;
  const duplicateOf = value && typeof value === "object" ? Reflect.get(value, "duplicateOf") : undefined;
  const explanation = value && typeof value === "object" ? Reflect.get(value, "explanation") : undefined;
  if (typeof articleId !== "string" || !articleId.trim() || !REASONS.some(known => known === reason)) {
    throw new Error("hide_articles needs an articleId and a supported reason for each article.");
  }
  return { articleId: articleId.trim(), reason: reason as HideArticleRequest["reason"],
    duplicateOf: typeof duplicateOf === "string" ? duplicateOf.trim() : "",
    explanation: typeof explanation === "string" ? explanation.trim().slice(0, 200) : "" };
}

export function runHideArticlesTool(input: unknown, context: MapAgentContext): HideArticlesResult {
  const articles = input && typeof input === "object" ? Reflect.get(input, "articles") : undefined;
  if (!Array.isArray(articles) || !articles.length || articles.length > 20) throw new Error("hide_articles requires one to twenty articles.");
  if (!context.hideArticles) throw new Error("Hiding articles is not available in this session.");
  return context.hideArticles(articles.map(readRequest));
}
