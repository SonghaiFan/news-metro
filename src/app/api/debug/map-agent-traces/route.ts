import {
  clearMapAgentTraces,
  readMapAgentTraces,
} from "@/features/map-agent/debug/mapAgentTraceStore.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function debugEnabled(): boolean {
  return /^(1|true|yes)$/i.test(String(process.env.OPENAI_PLAN_LOG_REQUESTS ?? "").trim());
}

function unavailable(): Response {
  return Response.json(
    { error: "The map-agent trace is available only in local development." },
    { status: 404 },
  );
}

export async function GET(): Promise<Response> {
  if (process.env.NODE_ENV === "production") return unavailable();
  return Response.json(
    { enabled: debugEnabled(), traces: readMapAgentTraces() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(): Promise<Response> {
  if (process.env.NODE_ENV === "production") return unavailable();
  clearMapAgentTraces();
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
