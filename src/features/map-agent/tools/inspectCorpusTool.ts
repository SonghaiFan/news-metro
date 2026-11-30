import { inspectArticleCorpus } from "@/features/map-agent/services/inspectArticleCorpus.ts";
import type {
  ArticleCorpusInspection,
  FunctionToolDefinition,
  MapAgentContext,
} from "@/features/map-agent/types.ts";

export const INSPECT_CORPUS_TOOL: FunctionToolDefinition = Object.freeze({
  type: "function",
  name: "inspect_corpus",
  description: "List the articles in the current evidence corpus with their IDs, dates, publishers, and content availability. Use this before choosing evidence to inspect or include in a map.",
  parameters: {
    type: "object",
    properties: {},
    required: [],
    additionalProperties: false,
  },
  strict: true,
});

function validateInput(value: unknown): void {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("inspect_corpus input must be an object.");
  }
  if (Reflect.ownKeys(value).length) {
    throw new Error("inspect_corpus does not accept arguments.");
  }
}

export function runInspectCorpusTool(
  input: unknown,
  context: MapAgentContext,
): ArticleCorpusInspection {
  validateInput(input);
  return inspectArticleCorpus(context.articles);
}
