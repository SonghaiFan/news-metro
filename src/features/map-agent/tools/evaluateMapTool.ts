import { describeMapQuality } from "@/domain/mapQuality.ts";
import type {
  FunctionToolDefinition,
  MapAgentContext,
  MapEvaluation,
} from "@/features/map-agent/types.ts";

export const EVALUATE_MAP_TOOL: FunctionToolDefinition = Object.freeze({
  type: "function",
  name: "evaluate_map",
  description: "Evaluate the current map's evidence coverage and visual density. Returns qualitative levels and actionable advice without exposing raw measurements.",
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
    throw new Error("evaluate_map input must be an object.");
  }
  if (Reflect.ownKeys(value).length) {
    throw new Error("evaluate_map does not accept arguments.");
  }
}

export function runEvaluateMapTool(
  input: unknown,
  context: MapAgentContext,
): MapEvaluation {
  validateInput(input);
  if (!context.mapQualityMeasurements) {
    throw new Error("The current map has not been measured yet.");
  }

  return describeMapQuality(context.mapQualityMeasurements);
}
