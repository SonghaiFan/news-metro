import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { beeswarmLayout } from "../src/lib/map/axisSwarm.js";
import { createAxisSwarmCache } from "../src/features/map/utils/axisSwarmCache.ts";
import { renderHorizontalTimeAxes } from "../src/features/map/adapters/renderHorizontalTimeAxes.ts";
import { renderVerticalTimeAxes } from "../src/features/map/adapters/renderVerticalTimeAxes.ts";

function fixture() {
  const dom = new JSDOM('<svg id="x"></svg><svg id="y"></svg><svg id="canvas"></svg>');
  const svg = id => dom.window.document.getElementById(id);
  return {
    dom,
    context: {
      xSvgElement: svg("x"), ySvgElement: svg("y"), canvasAxisSvg: svg("canvas"),
      width: 800, height: 600, xRailHeight: 32, yRailWidth: 56,
      projectBounds: { leftX: 120, rightX: 1640, topY: 130, bottomY: 770 },
      projectedX: [200, 400], projectedY: [150, 450],
      xSwarm: [{ id: "a", sourceIndex: 0, x: 200, y: -3 }, { id: "b", sourceIndex: 1, x: 400, y: -3 }],
      ySwarm: [{ id: "a", sourceIndex: 0, x: -3, y: 150 }, { id: "b", sourceIndex: 1, x: -3, y: 450 }],
      activeClass: ({ id }) => `axis-swarm-point${id === "a" ? " active" : ""}`,
      axes: { y: { kind: "semantic_contrast" } },
      semanticLabels: [
        { value: 1, label: "Investment", detail: "Meaning +1" },
        { value: 0, label: "Neutral", detail: "Meaning 0" },
        { value: -1, label: "Infrastructure", detail: "Meaning -1" },
      ],
      start: Date.UTC(2026, 8, 1), span: 86400000 * 10,
    },
  };
}

test("unchanged axis projections reuse layouts; moving one axis recomputes only that axis", () => {
  const calls = [];
  const cache = createAxisSwarmCache((values, orientation) => {
    calls.push(orientation);
    return values.flatMap((value, sourceIndex) => Number.isFinite(value)
      ? [{ sourceIndex, x: value, y: -3 }] : []);
  });
  const ids = ["a", "b", "outside"];
  const x = cache.layout([1, 2, NaN], ids, "x");
  const y = cache.layout([3, 4, NaN], ids, "y");
  assert.equal(cache.layout([1, 2, NaN], [...ids], "x"), x);
  assert.equal(cache.layout([3, 4, NaN], [...ids], "y"), y);
  assert.deepEqual(calls, ["x", "y"]);
  assert.notEqual(cache.layout([2, 3, NaN], ids, "x"), x);
  assert.equal(cache.layout([3, 4, NaN], ids, "y"), y);
  assert.deepEqual(calls, ["x", "y", "x"]);
});

test("swarm caches invalidate on membership changes and never retain caller-owned arrays", () => {
  const cache = createAxisSwarmCache();
  const positions = [30, 30, 50], ids = ["a", "b", "c"];
  const original = cache.layout(positions, ids, "x");
  assert.deepEqual(original, beeswarmLayout(positions, "x", 4.5)
    .map(point => ({ ...point, id: ids[point.sourceIndex] })));
  ids[0] = "replacement";
  assert.equal(cache.layout(positions, ids, "x")[0].id, "replacement");
  positions[0] = 100;
  const changed = cache.layout(positions, ids, "x");
  assert.notDeepEqual(changed, original);
  assert.equal(original.find(point => point.sourceIndex === 0).id, "a");
});

test("horizontal axes retain keyed circles, update active state and hide constant semantic distributions", () => {
  const { dom, context } = fixture();
  try {
    renderHorizontalTimeAxes(context);
    const point = context.xSvgElement.querySelector("circle");
    assert.equal(context.xSvgElement.querySelectorAll("circle").length, 2);
    assert.equal(context.ySvgElement.querySelectorAll(".semantic-axis-copy-label").length, 3);
    assert.equal(context.canvasAxisSvg.querySelector(".canvas-semantic-zero").getAttribute("y1"), "300");
    renderHorizontalTimeAxes({ ...context, activeClass: () => "axis-swarm-point" });
    assert.equal(context.xSvgElement.querySelector("circle"), point);
    assert.equal(point.classList.contains("active"), false);
    renderHorizontalTimeAxes({ ...context, axes: { y: { kind: "constant" } }, semanticLabels: [] });
    assert.equal(context.ySvgElement.querySelectorAll(".d3-kde, .d3-beeswarm").length, 0);
    assert.equal(context.xSvgElement.querySelectorAll("circle").length, 2);
  } finally { dom.window.close(); }
});

test("vertical projection swaps semantic/time rails and updates the same canvas guide", () => {
  const { dom, context } = fixture();
  try {
    renderHorizontalTimeAxes(context);
    renderVerticalTimeAxes({ ...context,
      projectBounds: { leftX: 130, rightX: 770, topY: 120, bottomY: 1640 },
    });
    const guide = context.canvasAxisSvg.querySelector(".canvas-semantic-zero");
    assert.equal(guide.getAttribute("x1"), "400");
    assert.equal(guide.getAttribute("y1"), "0");
    assert.equal(context.canvasAxisSvg.querySelectorAll(".canvas-semantic-zero").length, 1);
    assert.ok(context.canvasAxisSvg.querySelectorAll(".canvas-time-axis-tick-vertical").length > 0);
    assert.ok(context.xSvgElement.textContent.includes("Investment"));
    assert.ok(context.ySvgElement.textContent.includes("Sept"));
  } finally { dom.window.close(); }
});

test("compiled time bounds win over corpus dates and offscreen zero guides are removed", () => {
  const { dom, context } = fixture();
  try {
    renderHorizontalTimeAxes({ ...context, axes: {
      x: { domain: [Date.UTC(2020, 0, 1), Date.UTC(2020, 0, 11)] },
    } });
    assert.ok(context.xSvgElement.textContent.includes("Jan"));
    assert.equal(context.xSvgElement.textContent.includes("Sept"), false);
    renderHorizontalTimeAxes({ ...context,
      projectBounds: { ...context.projectBounds, topY: -1000, bottomY: -400 },
    });
    assert.equal(context.canvasAxisSvg.querySelectorAll(".canvas-semantic-zero, .canvas-time-axis-tick").length, 0);
  } finally { dom.window.close(); }
});

test("canvas axes keep projecting when Present has no external axis rails", () => {
  const { dom, context } = fixture();
  try {
    const withoutRails = { ...context, xSvgElement: null, ySvgElement: null };
    renderHorizontalTimeAxes(withoutRails);
    const line = context.canvasAxisSvg.querySelector('.canvas-semantic-zero');
    const original = Number(line.getAttribute('y1'));
    renderHorizontalTimeAxes({ ...withoutRails,
      projectBounds: { ...context.projectBounds, topY: 230, bottomY: 870 },
    });
    assert.notEqual(Number(line.getAttribute('y1')), original);
    assert.equal(line.getAttribute('x1'), '0');
    assert.equal(line.getAttribute('x2'), '800');
    renderVerticalTimeAxes({ ...withoutRails,
      projectBounds: { leftX: 130, rightX: 770, topY: 120, bottomY: 1640 },
    });
    assert.equal(line.getAttribute('x1'), '400');
    assert.equal(line.getAttribute('y2'), '600');
  } finally { dom.window.close(); }
});
