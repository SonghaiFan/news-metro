import { toUserFacingError } from "@/lib/shared/userFacingError.js";
import type { MapAgentActivity } from "@/features/map-agent/types.ts";

interface StreamMapPlanOptions {
  signal?: AbortSignal;
  onActivity: (activity: MapAgentActivity) => void;
  fetchImpl?: typeof fetch;
}

const ACTIVITY_STAGES = new Set<MapAgentActivity["stage"]>([
  "reviewing",
  "reading",
  "searching",
  "hiding",
  "designing",
  "compiling",
  "repairing",
  "complete",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readActivity(value: unknown): MapAgentActivity | null {
  if (!isRecord(value) || typeof value.stage !== "string"
    || !ACTIVITY_STAGES.has(value.stage as MapAgentActivity["stage"])
    || typeof value.message !== "string") return null;
  return {
    stage: value.stage as MapAgentActivity["stage"],
    message: value.message,
  };
}

/** Reads progress events and returns the final map-suggestion payload. */
export async function streamMapPlanSuggestions(
  payload: unknown,
  options: StreamMapPlanOptions,
): Promise<unknown> {
  try {
    const response = await (options.fetchImpl ?? fetch)("/api/plans/suggest/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: options.signal,
    });
    if (!response.ok || !response.body) {
      throw new Error(`The request failed (${response.status}).`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let result: unknown;

    const consumeLine = (line: string): void => {
      if (!line.trim()) return;
      const event: unknown = JSON.parse(line);
      if (!isRecord(event) || typeof event.type !== "string") {
        throw new Error("Map-agent stream returned an invalid event.");
      }
      if (event.type === "activity") {
        const activity = readActivity(event.activity);
        if (!activity) throw new Error("Map-agent stream returned invalid activity.");
        console.info("[map-agent]", activity.stage, activity.message);
        options.onActivity(activity);
      } else if (event.type === "result") {
        result = event.result;
      } else if (event.type === "error" && typeof event.error === "string") {
        throw new Error(event.error);
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(consumeLine);
      if (done) break;
    }
    consumeLine(buffer);
    if (result === undefined) throw new Error("Map-agent stream ended without a result.");
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw toUserFacingError(error);
  }
}
