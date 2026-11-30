import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraFollowingPage } from '../src/lib/map/presentationCamera.js';
const view = { width: 1200, height: 900 };
const camera = { center: { x: 24, y: -10 }, zoom: 2 };
const project = (point, c) => ({ x: (point.x - c.center.x) * c.zoom + view.width / 2, y: (point.y - c.center.y) * c.zoom + view.height / 2 });
test('outer page zoom and pan preserve every world point in page coordinates', () => {
  const from = { left: 100, top: 40, width: 800 };
  const to = { left: -60, top: 120, width: 1200 };
  const next = cameraFollowingPage(camera, view, from, to);
  for (const point of [{ x: 0, y: 0 }, { x: 500, y: -200 }]) {
    const before = project(point, camera), after = project(point, next);
    assert.ok(Math.abs((before.x - from.left) / from.width - (after.x - to.left) / to.width) < 1e-12);
    assert.ok(Math.abs((before.y - from.top) / from.width - (after.y - to.top) / to.width) < 1e-12);
  }
  const restored = cameraFollowingPage(next, view, to, from);
  assert.ok(Math.abs(restored.center.x - camera.center.x) < 1e-12);
  assert.ok(Math.abs(restored.center.y - camera.center.y) < 1e-12);
  assert.equal(restored.zoom, camera.zoom);
});
