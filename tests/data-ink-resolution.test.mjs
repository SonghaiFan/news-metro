import test from "node:test";
import assert from "node:assert/strict";
import {
  measureFrameDataInk,
  selectDataInkResolution,
} from "../src/domain/dataInkResolution.js";
import { compileArticleMapPlan } from "../src/server/news-api.mjs";

const projections = Array.from({ length: 8 }, (_, index) => ({
  articleId: `article-${index}`,
  position: { x: index * 100, y: index % 2 ? 100 : 0 },
}));

function frameWithStationCount(stationCount) {
  const stations = projections.slice(0, stationCount).map((projection, index) => ({
    id: `station-${index}`,
    articleIds: [projection.articleId],
    position: projection.position,
  }));
  return { projections, stations, tracks: [] };
}

test("data-ink selection calibrates a sparse route toward its ink target", () => {
  const result = selectDataInkResolution({
    startZoom: 1.5,
    buildFrame: () => ({
      ...frameWithStationCount(8),
      tracks: [{ stationIds: ["station-0", "station-1", "station-2", "station-3", "station-4", "station-5", "station-6", "station-7"] }],
    }),
  });

  assert.ok(result.zoom < 1.5);
  assert.equal(result.isThresholdMet, true);
});

test("data-ink evaluates an already-separated frame instead of stopping before calibration", () => {
  const result = selectDataInkResolution({
    startZoom: 1.5,
    buildFrame: () => frameWithStationCount(8),
  });

  assert.ok(result.zoom < 1.5);
  assert.equal(result.canIncreaseDetail, false);
});

test("data-ink includes route strokes as well as station dots", () => {
  const bare = measureFrameDataInk(frameWithStationCount(2));
  const routed = measureFrameDataInk({
    ...frameWithStationCount(2),
    tracks: [{ stationIds: ["station-0", "station-1"] }],
  });

  assert.ok(routed.ratio > bare.ratio);
});

test("adaptive plans persist the selected detail as a fixed frame resolution", async () => {
  const articles = Array.from({ length: 6 }, (_, index) => ({
    id: `cluster-${index}`,
    title: `Clustered evidence ${index}`,
    timestamp: "2026-09-01T00:00:00.000Z",
    semanticY: -0.05 + index * 0.02,
  }));
  const plan = {
    schemaVersion: 3, kind: "map_plan", title: "Adaptive detail", summary: "",
    coverage: { queries: ["cluster"], windowDays: 30, maxArticles: 24 },
    frame: {
      scope: { kind: "current_frame" },
      resolution: { kind: "adaptive", zoom: 1 },
      axes: { x: { kind: "published_time", direction: "ascending" }, y: { kind: "semantic_position" } },
      grouping: { kind: "visual_collision", density: "balanced", preserveConnections: true },
    },
    routes: [{ key: "evidence", label: "Evidence", select: { kind: "all" }, strategy: { kind: "chronological", direction: "ascending", maxStops: 0 } }],
  };

  const document = await compileArticleMapPlan({ plan, articles });
  assert.notEqual(document.frame.resolution.zoom, 1);
  assert.equal(document.provenance.mapPlan.frame.resolution.kind, "fixed");
  assert.equal(document.provenance.mapPlan.frame.resolution.zoom, document.frame.resolution.zoom);
  assert.ok(document.provenance.dataInk.ratio > 0);
});
