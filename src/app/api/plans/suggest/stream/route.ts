import { jsonError } from "@/server/api-response.mjs";
import { suggestMapPlans } from "@/server/plan-suggestions.mjs";
import type { MapAgentActivity } from "@/features/map-agent/types";

export const runtime = "nodejs";

type StreamEvent =
  | { type: "activity"; activity: MapAgentActivity }
  | { type: "result"; result: unknown }
  | { type: "error"; error: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Map suggestions failed.";
}

export async function POST(request: Request): Promise<Response> {
  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch (error) {
    return jsonError(error);
  }

  const encoder = new TextEncoder();
  let isStreamOpen = true;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent): void => {
        if (!isStreamOpen) return;
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      const reportActivity = (activity: MapAgentActivity): void => {
        console.info("[map-agent]", activity.stage, activity.message);
        send({ type: "activity", activity });
      };

      try {
        const result = await suggestMapPlans(requestBody, {
          onActivity: reportActivity,
        });
        send({ type: "result", result });
      } catch (error) {
        const message = errorMessage(error);
        console.error("[map-agent] failed", message);
        send({ type: "error", error: message });
      } finally {
        if (isStreamOpen) controller.close();
      }
    },
    cancel() {
      isStreamOpen = false;
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
