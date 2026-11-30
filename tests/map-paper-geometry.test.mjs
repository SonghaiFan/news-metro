import test from "node:test";
import assert from "node:assert/strict";
import { mergeCardContentBounds, squareScreenRectangle } from "../src/features/map/utils/squareCardBounds.js";

test("Explore paper expands a landscape frame into a centered square", () => {
  const card = squareScreenRectangle({ left: 20, top: 40, right: 220, bottom: 120 });

  assert.equal(card.left, 20);
  assert.equal(card.right, 220);
  assert.equal(card.top, -20);
  assert.equal(card.bottom, 180);
});

test("Explore paper expands a portrait frame into a centered square", () => {
  const card = squareScreenRectangle({ left: 20, top: 40, right: 100, bottom: 240 });

  assert.equal(card.left, -40);
  assert.equal(card.right, 160);
  assert.equal(card.top, 40);
  assert.equal(card.bottom, 240);
});

test("Explore paper keeps every visible annotation in one stable card extent", () => {
  const frame = { left: 100, top: 100, right: 300, bottom: 300 };
  const annotations = [
    { left: 40, top: 80, right: 180, bottom: 130 },
    { left: 220, top: 270, right: 360, bottom: 360 },
  ];

  assert.deepEqual(mergeCardContentBounds(frame, annotations), {
    left: 40, top: 80, right: 360, bottom: 360,
  });
  assert.deepEqual(mergeCardContentBounds(frame, annotations, false), frame);
});
