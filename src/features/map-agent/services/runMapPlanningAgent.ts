import type { MapAgentActivityListener, MapAgentContext } from "@/features/map-agent/types.ts";
import { createOpenAIMapAgentClient } from "@/features/map-agent/adapters/createOpenAIMapAgentClient.ts";
import { runMapAgentSession } from "./runMapAgentSession.ts";
import { GET_ARTICLE_DETAILS_TOOL } from "@/features/map-agent/tools/getArticleDetailsTool.ts";
import { HIDE_ARTICLES_TOOL } from "@/features/map-agent/tools/hideArticlesTool.ts";
import { SEARCH_NEWS_TOOL } from "@/features/map-agent/tools/searchNewsTool.ts";
import { INSPECT_CORPUS_TOOL } from "@/features/map-agent/tools/inspectCorpusTool.ts";

const MAX_PLANNING_TURNS = 8;

export interface MapPlanningAgentOptions {
  apiKey: string;
  model: string;
  question: string;
  instructions: string;
  context: MapAgentContext;
  responseSchema: () => Record<string, unknown>;
  reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
  logRequests?: boolean;
  fetchImpl?: typeof fetch;
  onActivity?: MapAgentActivityListener;
}

export interface MapPlanningAgentResult {
  payload: unknown;
  turnCount: number;
  toolCallCount: number;
}

/** Runs the evidence-reading agent and parses its schema-constrained answer. */
export async function runMapPlanningAgent(
  options: MapPlanningAgentOptions,
): Promise<MapPlanningAgentResult> {
  const createResponse = createOpenAIMapAgentClient({
    apiKey: options.apiKey,
    model: options.model,
    reasoningEffort: options.reasoningEffort,
    logRequests: options.logRequests,
    fetchImpl: options.fetchImpl,
  });
  const session = await runMapAgentSession({
    question: options.question,
    instructions: options.instructions,
    context: options.context,
    maxTurns: MAX_PLANNING_TURNS,
    firstToolName: INSPECT_CORPUS_TOOL.name,
    tools: [INSPECT_CORPUS_TOOL, GET_ARTICLE_DETAILS_TOOL, SEARCH_NEWS_TOOL, HIDE_ARTICLES_TOOL],
    responseFormat: () => ({
      type: "json_schema",
      name: "news_map_plans",
      strict: true,
      schema: options.responseSchema(),
    }),
    onActivity: options.onActivity,
  }, createResponse);

  try {
    return {
      payload: JSON.parse(session.finalText) as unknown,
      turnCount: session.turnCount,
      toolCallCount: session.toolCallCount,
    };
  } catch {
    throw new Error("The map agent returned an answer this app could not read.");
  }
}
