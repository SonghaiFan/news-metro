import test from "node:test";
import assert from "node:assert/strict";
import { layoutGridForResolution, snapMapPoint } from "../src/lib/map/layoutGrid.js";

test("resolution selects a finer layout lattice for detailed maps", () => {
  assert.equal(layoutGridForResolution(0.25).step, 48);
  assert.equal(layoutGridForResolution(1).step, 24);
  assert.equal(layoutGridForResolution(4).step, 12);
});

test("layout lattice snaps positions around the committed map origin", () => {
  const grid = layoutGridForResolution(1);
  assert.deepEqual(snapMapPoint({ x: 133, y: 165 }, grid), { x: 144, y: 154 });
  assert.deepEqual(snapMapPoint({ x: 155, y: 141 }, grid), { x: 144, y: 130 });
});
