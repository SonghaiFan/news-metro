import test from "node:test";
import assert from "node:assert/strict";
import { findLongestStationPath } from "../src/server/station-path.mjs";

// Unit vectors that share one component: every pair has the same similarity.
const vectors = (count, similarity) => Array.from({ length: count }, (_, index) => {
  const vector = new Array(count + 1).fill(0);
  vector[0] = Math.sqrt(similarity);
  vector[index + 1] = Math.sqrt(1 - similarity);
  return vector;
});
const stations = count => Array.from({ length: count }, (_, index) => ({ id: `s${index}`, time: index, articleIds: [`a${index}`] }));
const embeddings = list => new Map(list.map((vector, index) => [`a${index}`, vector]));

test("evenly related stations form a route instead of stopping at two", () => {
  const result = findLongestStationPath(stations(6), embeddings(vectors(6, 0.6)), { maxStations: 8, connections: [] });
  assert.equal(result.stationIds.length, 6);
});

test("a neighbour below the pair floor is still refused", () => {
  const list = vectors(4, 0.6).map(vector => [...vector, 0]);
  list[3] = [0, 0, 0, 0, 0, 1];
  const result = findLongestStationPath(stations(4), embeddings(list), { maxStations: 8, coherenceFloor: 0.55, connections: [] });
  assert.equal(result.stationIds.includes("s3"), false);
  assert.ok(result.diagnostics.windowFloor < result.diagnostics.coherenceFloor);
});

test("a strict window floor restores the old short route", () => {
  const result = findLongestStationPath(stations(6), embeddings(vectors(6, 0.6)), { maxStations: 8, coherenceFloor: 0.55, windowFloor: 0.55, connections: [] });
  assert.equal(result.stationIds.length, 2);
});
