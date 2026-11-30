import type {
  MapAgentContext,
  MapAgentActivityListener,
  MapAgentModelClient,
  MapAgentResponseFormat,
  MapAgentSessionResult,
  FunctionToolDefinition,
} from "@/features/map-agent/types.ts";
import { MAP_AGENT_TOOL_DEFINITIONS } from "@/features/map-agent/tools/mapAgentToolRegistry.ts";
import { runMapAgentToolCalls } from "./runMapAgentToolCalls.ts";

const DEFAULT_MAX_TURNS = 6;

export interface MapAgentSessionOptions {
  question: string;
  instructions: string;
  context: MapAgentContext;
  maxTurns?: number;
  firstToolName?: string;
  /** A function is re-read every turn, so the schema can follow a changing corpus. */
  responseFormat?: MapAgentResponseFormat | (() => MapAgentResponseFormat);
  tools?: readonly FunctionToolDefinition[];
  onActivity?: MapAgentActivityListener;
}

interface SessionState {
  input: readonly unknown[];
  turnCount: number;
  toolCallCount: number;
}

function validateOptions(options: MapAgentSessionOptions): void {
  if (!options.question.trim()) throw new Error("A map-design question is required.");
  if (!options.instructions.trim()) throw new Error("Map-agent instructions are required.");
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  if (!Number.isInteger(maxTurns) || maxTurns < 1 || maxTurns > 12) {
    throw new Error("maxTurns must be an integer from 1 to 12.");
  }
  if (options.firstToolName && !(options.tools ?? MAP_AGENT_TOOL_DEFINITIONS)
    .some(({ name }) => name === options.firstToolName)) {
    throw new Error(`First tool ${options.firstToolName} is not available to this session.`);
  }
}

function hasFunctionCallNamed(output: readonly unknown[], name: string): boolean {
  return output.some((item) => item && typeof item === "object"
    && Reflect.get(item, "type") === "function_call"
    && Reflect.get(item, "name") === name);
}

function functionCallNames(output: readonly unknown[]): string[] {
  return output.flatMap((item) => {
    if (!item || typeof item !== "object"
      || Reflect.get(item, "type") !== "function_call") return [];
    const name = Reflect.get(item, "name");
    return typeof name === "string" ? [name] : [];
  });
}

function requestedArticleIds(output: readonly unknown[]): string[] {
  return output.flatMap((item) => {
    if (!item || typeof item !== "object"
      || Reflect.get(item, "type") !== "function_call"
      || Reflect.get(item, "name") !== "get_article_details") return [];
    const argumentsJson = Reflect.get(item, "arguments");
    if (typeof argumentsJson !== "string") return [];
    try {
      const parsed: unknown = JSON.parse(argumentsJson);
      if (!parsed || typeof parsed !== "object") return [];
      const articleIds = Reflect.get(parsed, "articleIds");
      return Array.isArray(articleIds)
        ? articleIds.filter((articleId): articleId is string => typeof articleId === "string")
        : [];
    } catch {
      return [];
    }
  });
}

/** Runs one bounded Responses tool loop until the model returns a final answer. */
export async function runMapAgentSession(
  options: MapAgentSessionOptions,
  createResponse: MapAgentModelClient,
): Promise<MapAgentSessionResult> {
  validateOptions(options);
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  const tools = options.tools ?? MAP_AGENT_TOOL_DEFINITIONS;
  const emit = options.onActivity ?? (() => undefined);

  const runTurn = async (state: SessionState): Promise<MapAgentSessionResult> => {
    if (state.turnCount >= maxTurns) {
      throw new Error(`Map agent exceeded its ${maxTurns}-turn limit.`);
    }

    const isFinalTurn = state.turnCount === maxTurns - 1;
    emit({
      stage: state.turnCount === 0 ? "reviewing" : "designing",
      message: state.turnCount === 0
        ? `Turn 1/${maxTurns} · reviewing the index of ${options.context.articles.length} articles`
        : isFinalTurn
          ? `Turn ${state.turnCount + 1}/${maxTurns} · finalizing map schemas`
          : `Turn ${state.turnCount + 1}/${maxTurns} · comparing evidence and shaping map options`,
    });
    const response = await createResponse({
      instructions: options.instructions,
      input: state.input,
      tools,
      responseFormat: typeof options.responseFormat === "function" ? options.responseFormat() : options.responseFormat,
      toolChoice: state.turnCount === 0 && options.firstToolName
        ? { type: "function", name: options.firstToolName }
        : isFinalTurn ? "none" : "auto",
    });
    const calledTools = functionCallNames(response.output);
    const detailArticleIds = requestedArticleIds(response.output);
    if (calledTools.includes("inspect_corpus")) {
      const readableCount = options.context.articles.filter(({ content_status: contentStatus }) => contentStatus === "ok").length;
      emit({ stage: "reviewing", message: `Index ready · ${readableCount} readable articles available` });
    }
    detailArticleIds.forEach((articleId, index) => {
      const article = options.context.articles.find(({ id }) => id === articleId);
      emit({
        stage: "reading",
        message: `Reading ${index + 1}/${detailArticleIds.length} · ${article?.title || articleId}`,
      });
    });
    const hiddenBefore = options.context.articles.length;
    const toolOutputs = await runMapAgentToolCalls(response.output, options.context);
    if (calledTools.includes("hide_articles") && !calledTools.includes("search_news")) {
      const hiddenCount = hiddenBefore - options.context.articles.length;
      if (hiddenCount > 0) emit({ stage: "hiding", message: `Hid ${hiddenCount} ${hiddenCount === 1 ? "article" : "articles"} that weaken the story` });
    }
    const turnCount = state.turnCount + 1;

    if (state.turnCount === 0 && options.firstToolName
      && !hasFunctionCallNamed(response.output, options.firstToolName)) {
      throw new Error(`Map agent must call ${options.firstToolName} first.`);
    }

    if (!toolOutputs.length) {
      const finalText = response.outputText.trim();
      if (!finalText) throw new Error("Map agent returned no final answer.");
      emit({ stage: "designing", message: "Candidate map schemas drafted" });
      return {
        finalText,
        finalOutput: response.output,
        turnCount,
        toolCallCount: state.toolCallCount,
      };
    }

    return runTurn({
      input: [...state.input, ...response.output, ...toolOutputs],
      turnCount,
      toolCallCount: state.toolCallCount + toolOutputs.length,
    });
  };

  return runTurn({
    input: [{ role: "user", content: options.question.trim() }],
    turnCount: 0,
    toolCallCount: 0,
  });
}
