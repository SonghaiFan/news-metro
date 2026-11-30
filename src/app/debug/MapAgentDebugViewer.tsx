"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type TraceKind = "request" | "response" | "reasoning_summary";

interface TraceEntry {
  id: number;
  sessionId: string;
  turnNumber: number;
  kind: TraceKind;
  timestamp: string;
  payload: unknown;
}

interface TraceResponse {
  enabled: boolean;
  traces: TraceEntry[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function pretty(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

function requestSection(payload: unknown, key: string): unknown {
  return isRecord(payload) ? payload[key] : undefined;
}

function CodeBlock({ children }: { children: string }) {
  return <pre className="max-h-[34rem] overflow-auto whitespace-pre-wrap break-words bg-[#171916] p-4 font-mono text-[12px] leading-relaxed text-[#f3f3ef] selection:bg-[#f2d200] selection:text-[#171916]">{children}</pre>;
}

function RequestTrace({ trace }: { trace: TraceEntry }) {
  const prompt = requestSection(trace.payload, "instructions");
  const input = requestSection(trace.payload, "input");
  const model = requestSection(trace.payload, "model");
  const tools = requestSection(trace.payload, "tools");
  const toolChoice = requestSection(trace.payload, "tool_choice");
  const reasoning = requestSection(trace.payload, "reasoning");
  const responseFormat = requestSection(trace.payload, "text");

  return <article className="border-t border-line py-5">
    <header className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
      <div>
        <h3 className="m-0 text-base font-semibold text-ink">Request</h3>
        <p className="m-0 mt-1 font-mono text-[11px] text-muted">{String(model ?? "Unknown model")} | tool choice: {pretty(toolChoice)}</p>
      </div>
      <time className="font-mono text-[11px] text-muted">{new Date(trace.timestamp).toLocaleTimeString()}</time>
    </header>
    <div className="grid gap-3">
      <details open>
        <summary className="cursor-pointer py-2 text-xs font-semibold text-accent-deep">Full system instructions</summary>
        <CodeBlock>{pretty(prompt)}</CodeBlock>
      </details>
      <details open>
        <summary className="cursor-pointer py-2 text-xs font-semibold text-accent-deep">Input and accumulated history</summary>
        <CodeBlock>{pretty(input)}</CodeBlock>
      </details>
      <details>
        <summary className="cursor-pointer py-2 text-xs font-semibold text-accent-deep">Tools</summary>
        <CodeBlock>{pretty(tools)}</CodeBlock>
      </details>
      <details>
        <summary className="cursor-pointer py-2 text-xs font-semibold text-accent-deep">Reasoning and response contract</summary>
        <CodeBlock>{pretty({ reasoning, responseFormat })}</CodeBlock>
      </details>
    </div>
  </article>;
}

function ResponseTrace({ trace, summaries }: { trace: TraceEntry; summaries: TraceEntry[] }) {
  const response = isRecord(trace.payload) ? trace.payload : {};
  const rawPayload = response.payload;
  const output = isRecord(rawPayload) ? rawPayload.output : undefined;
  const outputText = isRecord(rawPayload) ? rawPayload.output_text : undefined;

  return <article className="border-t border-line py-5">
    <header className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
      <div>
        <h3 className="m-0 text-base font-semibold text-ink">Response</h3>
        <p className="m-0 mt-1 font-mono text-[11px] text-muted">HTTP {String(response.httpStatus ?? "?")} | {response.ok ? "accepted" : "failed"}</p>
      </div>
      <time className="font-mono text-[11px] text-muted">{new Date(trace.timestamp).toLocaleTimeString()}</time>
    </header>
    <section className="mb-4 border-l-4 border-[#f2d200] bg-selected px-4 py-3">
      <h4 className="m-0 text-xs font-semibold text-ink">Reasoning summary</h4>
      {summaries.length ? summaries.map((summary) => <p key={summary.id} className="m-0 mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{pretty(summary.payload)}</p>)
        : <p className="m-0 mt-2 text-sm leading-relaxed text-ink">No reasoning summary was returned for this turn.</p>}
    </section>
    <div className="grid gap-3">
      <details open>
        <summary className="cursor-pointer py-2 text-xs font-semibold text-accent-deep">Model output items</summary>
        <CodeBlock>{pretty(output)}</CodeBlock>
      </details>
      {typeof outputText === "string" && outputText ? <details open>
        <summary className="cursor-pointer py-2 text-xs font-semibold text-accent-deep">Final output text</summary>
        <CodeBlock>{outputText}</CodeBlock>
      </details> : null}
      <details>
        <summary className="cursor-pointer py-2 text-xs font-semibold text-accent-deep">Complete raw response</summary>
        <CodeBlock>{pretty(trace.payload)}</CodeBlock>
      </details>
    </div>
  </article>;
}

export function MapAgentDebugViewer() {
  const [data, setData] = useState<TraceResponse>({ enabled: false, traces: [] });
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [error, setError] = useState<string>("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/debug/map-agent-traces", { cache: "no-store" });
      if (!response.ok) throw new Error(`Trace request failed (${response.status}).`);
      const nextData = await response.json() as TraceResponse;
      setData(nextData);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Trace request failed.");
    }
  }, []);

  useEffect(() => {
    void refresh();
    if (!autoRefresh) return undefined;
    const interval = window.setInterval(() => void refresh(), 1_000);
    return () => window.clearInterval(interval);
  }, [autoRefresh, refresh]);

  const sessions = useMemo(() => [...new Set(data.traces.map(({ sessionId }) => sessionId))].reverse(), [data.traces]);
  useEffect(() => {
    if (!selectedSession || !sessions.includes(selectedSession)) {
      setSelectedSession(sessions[0] ?? "");
    }
  }, [selectedSession, sessions]);

  const selectedTraces = data.traces.filter(({ sessionId }) => sessionId === selectedSession);
  const turns = [...new Set(selectedTraces.map(({ turnNumber }) => turnNumber))].sort((a, b) => a - b);

  const clear = async () => {
    await fetch("/api/debug/map-agent-traces", { method: "DELETE" });
    setData((current) => ({ ...current, traces: [] }));
    setSelectedSession("");
  };

  return <main className="min-h-dvh bg-paper px-4 py-5 font-sans text-ink md:px-7 md:py-7">
    <header className="mx-auto flex max-w-[1500px] flex-wrap items-start justify-between gap-5 border-b-2 border-ink pb-5">
      <div>
        <a className="text-xs font-semibold text-accent-deep no-underline hover:underline" href="/">Back to news_metro</a>
        <h1 className="m-0 mt-3 text-3xl font-bold tracking-tight md:text-4xl">Map Agent trace</h1>
        <p className="m-0 mt-2 max-w-[70ch] text-sm leading-relaxed text-muted">Full prompts, tool history, provider reasoning summaries and raw responses. Private hidden chain-of-thought is not available.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-10 items-center gap-2 border border-line bg-panel px-3 text-xs font-semibold">
          <input checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} type="checkbox" />
          Live refresh
        </label>
        <button className="min-h-10 border border-line bg-panel px-3 text-xs font-semibold text-ink hover:bg-control active:translate-y-px" onClick={() => void refresh()} type="button">Refresh</button>
        <button className="min-h-10 border border-ink bg-ink px-3 text-xs font-semibold text-white hover:bg-[#353535] active:translate-y-px" onClick={() => void clear()} type="button">Clear trace</button>
      </div>
    </header>

    <div className="mx-auto grid max-w-[1500px] gap-6 py-6 md:grid-cols-[17rem_minmax(0,1fr)]">
      <aside>
        <h2 className="m-0 text-xs font-semibold text-muted">Sessions</h2>
        <p className="m-0 mt-1 font-mono text-[11px] text-muted">{sessions.length} retained | {data.traces.length} events</p>
        <div className="mt-4 grid gap-1">
          {sessions.map((sessionId, index) => {
            const sessionTraces = data.traces.filter((trace) => trace.sessionId === sessionId);
            const model = requestSection(sessionTraces.find(({ kind }) => kind === "request")?.payload, "model");
            return <button key={sessionId} aria-pressed={selectedSession === sessionId}
              className="min-h-12 border-0 border-l-4 border-transparent bg-transparent px-3 py-2 text-left hover:bg-control aria-pressed:border-accent-deep aria-pressed:bg-selected"
              onClick={() => setSelectedSession(sessionId)} type="button">
              <strong className="block text-sm">Session {sessions.length - index}</strong>
              <span className="mt-1 block truncate font-mono text-[10px] text-muted">{String(model ?? "Unknown")} | {sessionId.slice(0, 8)}</span>
            </button>;
          })}
        </div>
      </aside>

      <section aria-live="polite">
        {error ? <p className="m-0 border-l-4 border-red-700 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">{error}</p> : null}
        {!data.enabled ? <div className="border-l-4 border-[#f2d200] bg-selected px-4 py-3">
          <h2 className="m-0 text-sm font-semibold">Tracing is disabled</h2>
          <p className="m-0 mt-1 text-sm text-muted">Set OPENAI_PLAN_LOG_REQUESTS=true in .env, restart the server, then run a new map request.</p>
        </div> : null}
        {data.enabled && !sessions.length ? <div className="border-t border-line py-12">
          <h2 className="m-0 text-xl font-semibold">No Agent calls recorded yet</h2>
          <p className="m-0 mt-2 text-sm text-muted">Keep this page open, return to the app and generate map suggestions.</p>
        </div> : null}
        {turns.map((turnNumber) => {
          const turnTraces = selectedTraces.filter((trace) => trace.turnNumber === turnNumber);
          const request = turnTraces.find(({ kind }) => kind === "request");
          const response = turnTraces.find(({ kind }) => kind === "response");
          const summaries = turnTraces.filter(({ kind }) => kind === "reasoning_summary");
          return <section key={turnNumber} className="mb-8">
            <div className="sticky top-0 z-[1] flex items-baseline justify-between border-b border-ink bg-paper/95 py-3 backdrop-blur-sm">
              <h2 className="m-0 text-xl font-bold">Turn {turnNumber}</h2>
              <span className="font-mono text-[11px] text-muted">{turnTraces.length} events</span>
            </div>
            {request ? <RequestTrace trace={request} /> : null}
            {response ? <ResponseTrace summaries={summaries} trace={response} /> : <p className="border-t border-line py-5 text-sm text-muted">Waiting for model response...</p>}
          </section>;
        })}
      </section>
    </div>
  </main>;
}
