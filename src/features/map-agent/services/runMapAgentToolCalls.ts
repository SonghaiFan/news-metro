import type {
  MapAgentContext,
  MapAgentFunctionCall,
  MapAgentFunctionCallOutput,
} from "@/features/map-agent/types.ts";
import { executeMapAgentTool } from "@/features/map-agent/tools/mapAgentToolRegistry.ts";

function requiredStringProperty(value: object, property: string): string {
  const propertyValue = Reflect.get(value, property);
  if (typeof propertyValue !== "string" || !propertyValue.trim()) {
    throw new Error(`Function call requires a non-empty ${property}.`);
  }
  return propertyValue;
}

function parseFunctionCall(item: unknown): MapAgentFunctionCall | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  if (Reflect.get(item, "type") !== "function_call") return null;

  return {
    type: "function_call",
    callId: requiredStringProperty(item, "call_id"),
    name: requiredStringProperty(item, "name"),
    argumentsJson: requiredStringProperty(item, "arguments"),
  };
}

function parseArguments(argumentsJson: string): unknown {
  try {
    return JSON.parse(argumentsJson) as unknown;
  } catch {
    throw new Error("Tool arguments must be valid JSON.");
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Tool execution failed.";
}

function serializeOutput(value: unknown): string {
  return JSON.stringify(value) ?? "null";
}

async function executeFunctionCall(
  call: MapAgentFunctionCall,
  context: MapAgentContext,
): Promise<MapAgentFunctionCallOutput> {
  try {
    const result = await executeMapAgentTool(
      call.name,
      parseArguments(call.argumentsJson),
      context,
    );
    return {
      type: "function_call_output",
      call_id: call.callId,
      output: serializeOutput(result),
    };
  } catch (error) {
    return {
      type: "function_call_output",
      call_id: call.callId,
      output: serializeOutput({ error: errorMessage(error) }),
    };
  }
}

/** Converts Responses API function calls into replayable tool output items. */
export async function runMapAgentToolCalls(
  responseOutput: readonly unknown[],
  context: MapAgentContext,
): Promise<MapAgentFunctionCallOutput[]> {
  const functionCalls = responseOutput
    .map(parseFunctionCall)
    .filter((call): call is MapAgentFunctionCall => call !== null);

  return Promise.all(functionCalls.map((call) => executeFunctionCall(call, context)));
}
