import test from 'node:test';
import assert from 'node:assert/strict';
import { coupledZoomFactor, resolutionFromSlider, resolutionToSlider } from '../src/lib/context/frameResolution.js';

test('slider spans the resolution range with equal proportional steps', () => {
  assert.equal(resolutionFromSlider(0), 0.1);
  assert.ok(Math.abs(resolutionFromSlider(100) - 12) < 1e-12);
  for (const value of [0.1, 0.37, 1, 3.4, 12]) {
    assert.ok(Math.abs(resolutionFromSlider(resolutionToSlider(value)) - value) < 1e-12);
  }
  assert.ok(Math.abs(resolutionFromSlider(60) / resolutionFromSlider(50)
    - resolutionFromSlider(30) / resolutionFromSlider(20)) < 1e-12);
});

test('coupled zoom preserves the node screen size at both camera and resolution limits', () => {
  for (const [camera, resolution, requested] of [[4, 1, 1.25], [11, 2, 2], [2, 11, 2], [0.12, 2, 0.5], [2, 0.12, 0.5], [12, 1, 2], [1, 0.1, 0.5]]) {
    const factor = coupledZoomFactor(camera, resolution, requested);
    const c = camera * factor, r = resolution * factor;
    assert.ok(c >= 0.1 && c <= 12);
    assert.ok(r >= 0.1 && r <= 12);
    assert.ok(Math.abs(c / r - camera / resolution) < 1e-12);
  }
});
