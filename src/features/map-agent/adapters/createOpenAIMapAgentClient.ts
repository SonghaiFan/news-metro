import type {
  MapAgentModelClient,
  MapAgentModelResponse,
} from "@/features/map-agent/types.ts";
import { appendMapAgentTrace } from "@/features/map-agent/debug/mapAgentTraceStore.ts";

export interface OpenAIMapAgentClientOptions {
  apiKey: string;
  model: string;
  reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
  logRequests?: boolean;
  fetchImpl?: typeof fetch;
}

function property(value: unknown, name: string): unknown {
  return value && typeof value === "object" ? Reflect.get(value, name) : undefined;
}

function responseText(payload: unknown): string {
  const directText = property(payload, "output_text");
  if (typeof directText === "string") return directText;

  const output = property(payload, "output");
  if (!Array.isArray(output)) return "";
  return output
    .flatMap((item) => {
      const content = property(item, "content");
      return Array.isArray(content) ? content : [];
    })
    .filter((item) => property(item, "type") === "output_text")
    .map((item) => property(item, "text"))
    .filter((text): text is string => typeof text === "string")
    .join("");
}

function modelResponse(payload: unknown): MapAgentModelResponse {
  const output = property(payload, "output");
  if (!Array.isArray(output)) throw new Error("OpenAI returned an invalid response output.");
  return { output, outputText: responseText(payload) };
}

function reasoningSummaries(payload: unknown): string[] {
  const output = property(payload, "output");
  if (!Array.isArray(output)) return [];
  return output
    .filter((item) => property(item, "type") === "reasoning")
    .flatMap((item) => {
      const summary = property(item, "summary");
      return Array.isArray(summary) ? summary : [];
    })
    .map((item) => property(item, "text"))
    .filter((text): text is string => typeof text === "string" && Boolean(text.trim()));
}

function logPayload(
  turnNumber: number,
  direction: "REQUEST" | "RESPONSE",
  payload: unknown,
): void {
  const heading = `MAP AGENT · TURN ${turnNumber} · ${direction}`;
  console.info(`\n┌─ ${heading} ${"─".repeat(24)}`);
  console.info(JSON.stringify(payload, null, 2));
  console.info(`└─ END ${direction} ${"─".repeat(32)}\n`);
}

/** Creates the HTTP boundary used by the provider-independent agent session. */
export function createOpenAIMapAgentClient(
  options: OpenAIMapAgentClientOptions,
): MapAgentModelClient {
  const apiKey = options.apiKey.trim();
  const model = options.model.trim();
  if (!apiKey) throw new Error("An OpenAI API key is required.");
  if (!model) throw new Error("An OpenAI map-agent model is required.");
  const fetchImpl = options.fetchImpl ?? fetch;
  let turnNumber = 0;
  const sessionId = globalThis.crypto.randomUUID();

  return async (request) => {
    turnNumber += 1;
    const currentTurn = turnNumber;
    const requestBody = {
      model,
      instructions: request.instructions,
      input: request.input,
      tools: request.tools,
      tool_choice: request.toolChoice ?? "auto",
      ...(options.reasoningEffort && !/^gpt-[34]/.test(model)
        ? { reasoning: { effort: options.reasoningEffort, summary: "auto" } }
        : {}),
      ...(request.responseFormat
        ? { text: { format: request.responseFormat } }
        : {}),
    };
    if (options.logRequests) {
      logPayload(currentTurn, "REQUEST", requestBody);
      appendMapAgentTrace({
        sessionId,
        turnNumber: currentTurn,
        kind: "request",
        payload: requestBody,
      });
    }
    const response = await fetchImpl("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept-Encoding": "identity",
      },
      body: JSON.stringify(requestBody),
    });
    const payload: unknown = await response.json().catch(() => ({}));
    if (options.logRequests) {
      const responseTrace = {
        httpStatus: response.status,
        ok: response.ok,
        payload,
      };
      logPayload(currentTurn, "RESPONSE", responseTrace);
      appendMapAgentTrace({
        sessionId,
        turnNumber: currentTurn,
        kind: "response",
        payload: responseTrace,
      });
    }
    if (!response.ok) {
      const message = property(property(payload, "error"), "message");
      throw new Error(
        typeof message === "string"
          ? message
          : `OpenAI map-agent request failed with status ${response.status}.`,
      );
    }
    if (options.logRequests) {
      const summaries = reasoningSummaries(payload);
      summaries.forEach((summary) => {
        console.info(`[map-agent] Turn ${currentTurn} · reasoning summary\n${summary}\n`);
        appendMapAgentTrace({
          sessionId,
          turnNumber: currentTurn,
          kind: "reasoning_summary",
          payload: summary,
        });
      });
    }
    return modelResponse(payload);
  };
}
