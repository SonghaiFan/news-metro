import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { useMapNavigation } from "../src/features/map/hooks/useMapNavigation.ts";

test("manual navigation and unmount cancel pending map reveals; reduced motion commits immediately", async context => {
  const dom = new JSDOM("<div id='root'></div>");
  const priorWindow = globalThis.window;
  const priorDocument = globalThis.document;
  const priorAct = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  let nextId = 0;
  let isReducedMotion = false;
  const frames = new Map(), timers = new Map();
  dom.window.requestAnimationFrame = callback => { frames.set(++nextId, callback); return nextId; };
  dom.window.cancelAnimationFrame = id => frames.delete(id);
  dom.window.setTimeout = callback => { timers.set(++nextId, callback); return nextId; };
  dom.window.clearTimeout = id => timers.delete(id);
  dom.window.matchMedia = () => ({ matches: isReducedMotion });
  const root = createRoot(dom.window.document.getElementById("root"));
  let navigation;
  function Probe() { navigation = useMapNavigation(); return null; }
  context.after(() => {
    dom.window.close();
    globalThis.window = priorWindow;
    globalThis.document = priorDocument;
    globalThis.IS_REACT_ACT_ENVIRONMENT = priorAct;
  });
  let commitCount = 0;
  try {
    await act(() => root.render(createElement(Probe)));
    await act(() => navigation.revealPreparedMap("explore", () => { commitCount += 1; }));
    assert.equal(navigation.isMapRevealPending, true);
    await act(() => navigation.transitionToMode("read"));
    assert.equal(frames.size, 0);
    assert.equal(navigation.mode, "read");
    assert.equal(commitCount, 0);

    await act(() => navigation.revealPreparedMap("explore", () => { commitCount += 1; }));
    await act(() => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback()); });
    assert.equal(timers.size, 1);
    await act(() => navigation.transitionToMode("frame"));
    assert.equal(timers.size, 0);
    assert.equal(navigation.modeRef.current, "frame");

    isReducedMotion = true;
    await act(() => navigation.revealPreparedMap("explore", () => { commitCount += 1; }));
    assert.equal(navigation.mode, "explore");
    assert.equal(navigation.isMapRevealPending, false);
    assert.equal(commitCount, 1);
    isReducedMotion = false;
    await act(() => navigation.revealPreparedMap("read"));
  } finally {
    await act(() => root.unmount());
  }
  assert.equal(frames.size, 0);
  assert.equal(timers.size, 0);
});
