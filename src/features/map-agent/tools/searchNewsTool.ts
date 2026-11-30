import { inspectArticleCorpus } from "@/features/map-agent/services/inspectArticleCorpus.ts";
import type { CorpusArticleEntry, FunctionToolDefinition, MapAgentContext } from "@/features/map-agent/types.ts";

export const SEARCH_NEWS_TOOL: FunctionToolDefinition = Object.freeze({
  type: "function",
  name: "search_news",
  description: "Search for more news when the corpus is missing a cause, response, turning point, viewpoint or outcome the story needs. Returns newly added readable articles, which can then be read and used in the map. At most three searches.",
  parameters: {
    type: "object",
    properties: { query: { type: "string", description: "A focused news query of 2 to 6 words about the same topic the reader searched." } },
    required: ["query"],
    additionalProperties: false,
  },
  strict: true,
});

export async function runSearchNewsTool(input: unknown, context: MapAgentContext): Promise<{ added: CorpusArticleEntry[] }> {
  const query = input && typeof input === "object" ? Reflect.get(input, "query") : undefined;
  if (typeof query !== "string" || !query.trim() || query.trim().length > 80) throw new Error("search_news needs a query of 1 to 80 characters.");
  if (!context.searchNews) throw new Error("Follow-up search is not available in this session.");
  return { added: inspectArticleCorpus(await context.searchNews(query.trim())).articles };
}
