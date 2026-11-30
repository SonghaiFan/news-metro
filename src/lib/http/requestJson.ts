import { toUserFacingError } from "@/lib/shared/userFacingError.js";

export interface RequestOptions {
  logError?: boolean;
  signal?: AbortSignal;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Domain services validate the unknown response before exposing it to hooks. */
export async function requestJson(
  path: string,
  payload: unknown,
  { logError = true, signal }: RequestOptions = {},
): Promise<unknown> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
    const result: unknown = await response.json().catch((error: unknown) => {
      if (response.ok) throw error;
      return null;
    });
    if (!response.ok) {
      const message = isRecord(result) && typeof result.error === "string"
        ? result.error : `The request failed (${response.status}).`;
      throw new Error(message);
    }
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    if (logError) console.error(`${path} failed`, error);
    throw toUserFacingError(error);
  }
}
