import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectorLayout, INSPECTOR_MIN_WIDTH, INSPECTOR_MAX_WIDTH } from '../src/lib/context/inspectorLayout.js';

test('floating inspector widths stay within readable column limits', () => {
  for (const width of [320, 390, 720, 1082, 1440, 1920]) {
    const layout = inspectorLayout(width);
    assert.ok(layout.panelWidth >= INSPECTOR_MIN_WIDTH);
    assert.ok(layout.panelWidth <= INSPECTOR_MAX_WIDTH);
    if (!layout.sheet) assert.ok(layout.panelWidth + 24 <= width);
  }
});

test('narrow screens stack cards when two compact columns cannot fit', () => {
  assert.equal(inspectorLayout(575).sheet, true);
  assert.equal(inspectorLayout(576).sheet, false);
});
