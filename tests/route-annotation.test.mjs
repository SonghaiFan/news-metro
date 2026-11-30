import test from "node:test";
import assert from "node:assert/strict";
import {
  createMultiTrackMetroModel,
  routeAnnotationStationIds,
} from "../src/lib/map/displayPath.js";
import { stationCoverImageUrl } from "../src/lib/map/stationCoverImage.js";

test("route annotations retain start, end and the strongest semantic station", () => {
  const stationIds = routeAnnotationStationIds([
    { id: "start", semanticY: 0.1 },
    { id: "middle", semanticY: -0.8 },
    { id: "peak", semanticY: 0.9 },
    { id: "end", semanticY: 0.2 },
  ]);

  assert.deepEqual(stationIds, ["start", "peak", "end"]);
});

test("route annotations do not duplicate a semantic peak at either endpoint", () => {
  const stationIds = routeAnnotationStationIds([
    { id: "start", semanticY: -0.9 },
    { id: "end", semanticY: 0.2 },
  ]);

  assert.deepEqual(stationIds, ["start", "end"]);
});

test("horizontal semantic maps keep the time axis as a label exclusion boundary", () => {
  const stations = [
    { id: "start", center: { x: 120, y: 450 }, semanticY: 0, time: 0,
      members: [{ article: { id: "start", title: "Start", timestamp: "2026-09-01" } }] },
    { id: "end", center: { x: 240, y: 450 }, semanticY: 0, time: 1,
      members: [{ article: { id: "end", title: "End", timestamp: "2026-09-02" } }] },
  ];
  const model = createMultiTrackMetroModel(stations, [], [{
    id: "route", color: "#0101fd", pathResult: { stations, edges: [], compounds: [] },
  }]);

  assert.equal(model.map.tracks[0].stations[0].labelAvoidanceAxisY, 450);
});

test("station annotations use the same-origin cover route only for editorial images", () => {
  assert.equal(
    stationCoverImageUrl({ image_url: "https://images.example.com/story.jpg" }),
    "/api/map-cover?src=https%3A%2F%2Fimages.example.com%2Fstory.jpg",
  );
  assert.equal(stationCoverImageUrl({ image_url: "https://images.example.com/logo.png" }), null);
});

test("compound annotations use the first article with a cover and retain the remaining count", () => {
  const stations = [{
    id: "compound", center: { x: 120, y: 360 }, semanticY: 0.3, time: 0,
    members: [
      { article: { id: "without-cover", title: "First article without a cover", timestamp: "2026-09-01" } },
      { article: { id: "with-cover", title: "Covered article headline", timestamp: "2026-09-02", image_url: "https://images.example.com/covered.jpg" } },
    ],
  }, {
    id: "end", center: { x: 240, y: 360 }, semanticY: 0.1, time: 1,
    members: [{ article: { id: "end", title: "End", timestamp: "2026-09-03" } }],
  }];
  const model = createMultiTrackMetroModel(stations, [], [{
    id: "route", color: "#0101fd", pathResult: { stations, edges: [], compounds: [] },
  }]);
  const compound = model.map.tracks[0].stations[0];

  assert.equal(compound.representativeArticleId, "with-cover");
  assert.equal(compound.readerArticleIds[0], "with-cover");
  assert.equal(compound.annotationTitle, "Covered article headline");
  assert.equal(compound.annotationAdditionalArticleCount, 1);
  assert.match(compound.coverImageUrl, /covered.jpg/);
});
