const MAX_HISTORY = 300;
let sequence = 0;

function debugState() {
  if (typeof window === "undefined") return null;
  if (!window.__FRANK_MAP_DEBUG__) {
    window.__FRANK_MAP_DEBUG__ = {
      enabled: process.env.NODE_ENV !== "production",
      history: [],
      clear() {
        this.history.length = 0;
      },
    };
  }
  return window.__FRANK_MAP_DEBUG__;
}

export function mapDebug(event, details = {}) {
  const state = debugState();
  if (!state?.enabled) return;
  const entry = {
    sequence: ++sequence,
    event,
    at: new Date().toISOString(),
    ...details,
  };
  state.history.push(entry);
  if (state.history.length > MAX_HISTORY) state.history.shift();
  console.debug(`[FrankMap #${entry.sequence}] ${event}`, entry);
}
