import { requestJson } from "@/lib/http/requestJson.ts";
import { parseCoverageEvent, parseCoverageResult } from "./coverageResponse.ts";
import type { CoverageArticle, CoverageRequest, CoverageResult } from "@/features/search/types.ts";

type ArticleListener = (article: CoverageArticle) => void;

export async function requestCoverage(payload: CoverageRequest): Promise<CoverageResult> {
  return parseCoverageResult(await requestJson("/api/articles/search", payload));
}

async function* streamLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let hasFinished = false;
  try {
    do {
      const { done, value } = await reader.read();
      hasFinished = done;
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      yield* lines.filter(line => line.trim());
    } while (!hasFinished);
    if (buffer.trim()) yield buffer;
  } finally {
    if (!hasFinished) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function requestFullTextCoverage(
  payload: CoverageRequest,
  onArticle?: ArticleListener,
): Promise<CoverageResult> {
  const response = await fetch("/api/articles/search/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok || !response.body) throw new Error(`The request failed (${response.status}).`);
  for await (const line of streamLines(response.body)) {
    const event = parseCoverageEvent(line);
    if (event?.type === "article") onArticle?.(event.article);
    if (event?.type === "complete") return event.result;
    if (event?.type === "error") throw new Error(event.error);
  }
  throw new Error("The full-text search ended before it returned coverage.");
}
