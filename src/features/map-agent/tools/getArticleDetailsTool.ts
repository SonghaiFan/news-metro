import { getArticleDetails } from "@/features/map-agent/services/getArticleDetails.ts";
import type {
  ArticleDetails,
  FunctionToolDefinition,
  GetArticleDetailsInput,
  MapAgentContext,
} from "@/features/map-agent/types.ts";

export const GET_ARTICLE_DETAILS_TOOL: FunctionToolDefinition = Object.freeze({
  type: "function",
  name: "get_article_details",
  description: "Read the full text of one to ten articles already present in the current evidence corpus. Batch related articles into one call when their headlines are insufficient to judge their roles in the map.",
  parameters: {
    type: "object",
    properties: {
      articleIds: {
        type: "array",
        minItems: 1,
        maxItems: 10,
        items: { type: "string" },
        description: "One to ten exact IDs returned by inspect_corpus.",
      },
    },
    required: ["articleIds"],
    additionalProperties: false,
  },
  strict: true,
});

function parseInput(value: unknown): GetArticleDetailsInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("get_article_details input must be an object.");
  }
  const articleIds = Reflect.get(value, "articleIds");
  if (!Array.isArray(articleIds) || articleIds.length < 1 || articleIds.length > 10
    || articleIds.some((articleId) => typeof articleId !== "string" || !articleId.trim())) {
    throw new Error("get_article_details requires one to ten non-empty articleIds.");
  }
  const uniqueArticleIds = [...new Set(articleIds.map((articleId) => articleId.trim()))];
  if (uniqueArticleIds.length !== articleIds.length) {
    throw new Error("get_article_details articleIds must be unique.");
  }
  return { articleIds: uniqueArticleIds };
}

export function runGetArticleDetailsTool(
  input: unknown,
  context: MapAgentContext,
): ArticleDetails[] {
  const { articleIds } = parseInput(input);
  return articleIds.map((articleId) => getArticleDetails(context.articles, articleId));
}
