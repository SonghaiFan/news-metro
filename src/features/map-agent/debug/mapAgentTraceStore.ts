export type MapAgentTraceKind = "request" | "response" | "reasoning_summary";

export interface MapAgentDebugTrace {
  id: number;
  sessionId: string;
  turnNumber: number;
  kind: MapAgentTraceKind;
  timestamp: string;
  payload: unknown;
}

interface MapAgentTraceStore {
  nextId: number;
  traces: MapAgentDebugTrace[];
}

const MAX_TRACE_EVENTS = 160;
const globalTraceState = globalThis as typeof globalThis & {
  __FRANK_MAP_AGENT_TRACE_STORE__?: MapAgentTraceStore;
};

function traceStore(): MapAgentTraceStore {
  if (!globalTraceState.__FRANK_MAP_AGENT_TRACE_STORE__) {
    globalTraceState.__FRANK_MAP_AGENT_TRACE_STORE__ = { nextId: 1, traces: [] };
  }
  return globalTraceState.__FRANK_MAP_AGENT_TRACE_STORE__;
}

export function appendMapAgentTrace(
  trace: Omit<MapAgentDebugTrace, "id" | "timestamp">,
): MapAgentDebugTrace {
  const store = traceStore();
  const entry: MapAgentDebugTrace = {
    ...trace,
    id: store.nextId,
    timestamp: new Date().toISOString(),
  };
  store.nextId += 1;
  store.traces.push(entry);
  if (store.traces.length > MAX_TRACE_EVENTS) {
    store.traces.splice(0, store.traces.length - MAX_TRACE_EVENTS);
  }
  return entry;
}

export function readMapAgentTraces(): readonly MapAgentDebugTrace[] {
  return [...traceStore().traces];
}

export function clearMapAgentTraces(): void {
  traceStore().traces = [];
}
