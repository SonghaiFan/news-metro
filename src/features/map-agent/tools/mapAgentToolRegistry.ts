import type {
  FunctionToolDefinition,
  MapAgentContext,
} from "@/features/map-agent/types.ts";
import {
  EVALUATE_MAP_TOOL,
  runEvaluateMapTool,
} from "./evaluateMapTool.ts";
import {
  GET_ARTICLE_DETAILS_TOOL,
  runGetArticleDetailsTool,
} from "./getArticleDetailsTool.ts";
import { HIDE_ARTICLES_TOOL, runHideArticlesTool } from "./hideArticlesTool.ts";
import { runSearchNewsTool, SEARCH_NEWS_TOOL } from "./searchNewsTool.ts";
import {
  INSPECT_CORPUS_TOOL,
  runInspectCorpusTool,
} from "./inspectCorpusTool.ts";

type MapAgentToolHandler = (
  input: unknown,
  context: MapAgentContext,
) => unknown | Promise<unknown>;

interface RegisteredMapAgentTool {
  definition: FunctionToolDefinition;
  execute: MapAgentToolHandler;
}

const registeredTools: readonly RegisteredMapAgentTool[] = Object.freeze([
  {
    definition: INSPECT_CORPUS_TOOL,
    execute: runInspectCorpusTool,
  },
  {
    definition: GET_ARTICLE_DETAILS_TOOL,
    execute: runGetArticleDetailsTool,
  },
  { definition: SEARCH_NEWS_TOOL, execute: runSearchNewsTool },
  { definition: HIDE_ARTICLES_TOOL, execute: runHideArticlesTool },
  {
    definition: EVALUATE_MAP_TOOL,
    execute: runEvaluateMapTool,
  },
]);

const toolsByName: ReadonlyMap<string, RegisteredMapAgentTool> = new Map(
  registeredTools.map((tool) => [tool.definition.name, tool]),
);

if (toolsByName.size !== registeredTools.length) {
  throw new Error("Map agent tool names must be unique.");
}

/** Tool schemas safe to include in a future model request. */
export const MAP_AGENT_TOOL_DEFINITIONS: readonly FunctionToolDefinition[] =
  Object.freeze(registeredTools.map(({ definition }) => definition));

/** Executes a tool call against the current map-agent context. */
export async function executeMapAgentTool(
  name: string,
  input: unknown,
  context: MapAgentContext,
): Promise<unknown> {
  const registeredTool = toolsByName.get(name);
  if (!registeredTool) throw new Error(`Unknown map agent tool: ${name}.`);

  return registeredTool.execute(input, context);
}
