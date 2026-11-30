import test from 'node:test';
import assert from 'node:assert/strict';
import { presentationScopeStations } from '../src/lib/map/presentationScopeStations.js';

test('scope fit includes multi-article stations and ignores unrelated stations', () => {
  const map = JSON.stringify({ tracks: [{ stations: [
    { id: 'a', position: { x: 20, y: 30 }, articleIds: ['one', 'two'] },
    { id: 'b', position: { x: 80, y: 90 }, articleId: 'three' },
    { id: 'outside', position: { x: 1000, y: 1000 }, articleIds: ['four'] },
  ] }] });
  assert.deepEqual([...presentationScopeStations(map, ['two', 'three']).keys()], ['a', 'b']);
  assert.equal(presentationScopeStations(map, null).size, 0);
  assert.equal(presentationScopeStations(map, ['missing']).size, 0);
});
