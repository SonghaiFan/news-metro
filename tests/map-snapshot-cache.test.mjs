import test from "node:test";
import assert from "node:assert/strict";
import {
  MAP_SNAPSHOT_TTL_MS,
  mapSnapshotSignature,
  readCachedMapSnapshot,
  removeCachedMapSnapshot,
  resetMapSnapshotCacheMemory,
  writeCachedMapSnapshot,
} from "../src/lib/plans/mapSnapshotCache.js";

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

const preset = { key: "timeline", plan: { schemaVersion: 3, kind: "map_plan", frames: [{ key: "main" }] } };
const articles = [{ id: "b", text: "content can hydrate" }, { id: "a" }];
const snapshot = { document: { frame: { id: "frame-1" } }, frameState: { stationCount: 2 } };

test("map snapshots reuse an exact plan and article set without sharing mutable state", () => {
  const target = storage();
  resetMapSnapshotCacheMemory();
  assert.equal(writeCachedMapSnapshot(preset, articles, snapshot, { storage: target, now: 100 }), true);
  resetMapSnapshotCacheMemory();
  const cached = readCachedMapSnapshot(preset, [...articles].reverse().map(({ id }) => ({ id })), { storage: target, now: 101 });
  assert.deepEqual(cached, snapshot);
  cached.document.frame.id = "changed-by-caller";
  assert.equal(readCachedMapSnapshot(preset, articles, { storage: target, now: 102 }).document.frame.id, "frame-1");
});

test("article membership, plan changes, expiry, and explicit edits prevent reuse", () => {
  const target = storage();
  resetMapSnapshotCacheMemory();
  writeCachedMapSnapshot(preset, articles, snapshot, { storage: target, now: 100 });
  assert.equal(readCachedMapSnapshot(preset, [...articles, { id: "c" }], { storage: target, now: 101 }), null);
  assert.equal(readCachedMapSnapshot({ ...preset, plan: { ...preset.plan, title: "Changed" } }, articles, { storage: target, now: 101 }), null);
  assert.equal(readCachedMapSnapshot(preset, articles, { storage: target, now: 100 + MAP_SNAPSHOT_TTL_MS }), null);

  resetMapSnapshotCacheMemory();
  writeCachedMapSnapshot(preset, articles, snapshot, { storage: target, now: 200 });
  assert.equal(removeCachedMapSnapshot(preset, articles, { storage: target, now: 201 }), true);
  assert.equal(readCachedMapSnapshot(preset, articles, { storage: target, now: 202 }), null);
});

test("cache identity ignores article order and hydrated body fields", () => {
  assert.equal(
    mapSnapshotSignature(preset, articles),
    mapSnapshotSignature(preset, [{ id: "a", text: "different body" }, { id: "b" }]),
  );
});
