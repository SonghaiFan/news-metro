import { isRecord } from "@/lib/http/requestJson.ts";
import type { RouteCapabilities, RouteFinder } from "@/features/routes/types.ts";

function isRouteFinder(value: unknown): value is RouteFinder {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.label !== "string"
    || typeof value.description !== "string" || typeof value.input !== "string") return false;
  if (value.default !== undefined && typeof value.default !== "boolean") return false;
  if (value.defaults === undefined) return true;
  return isRecord(value.defaults)
    && (value.defaults.direction === undefined || ["ascending", "descending"].includes(String(value.defaults.direction)))
    && (value.defaults.maxStops === undefined || (typeof value.defaults.maxStops === "number" && Number.isFinite(value.defaults.maxStops)));
}

export function parseRouteCapabilities(value: unknown): RouteCapabilities {
  if (!isRecord(value) || !Array.isArray(value.routeFinders) || !value.routeFinders.every(isRouteFinder)) {
    throw new Error("The server returned invalid path finders.");
  }
  return { routeFinders: value.routeFinders };
}

export async function loadRouteFinders(signal: AbortSignal): Promise<RouteFinder[]> {
  const response = await fetch("/api/map-capabilities", { signal });
  if (!response.ok) throw new Error("Could not load path finders.");
  const capabilities = parseRouteCapabilities(await response.json());
  const availableFinders = capabilities.routeFinders.filter(finder => finder.input === "scope");
  if (!availableFinders.length) throw new Error("No automatic path finders registered.");
  return availableFinders;
}
