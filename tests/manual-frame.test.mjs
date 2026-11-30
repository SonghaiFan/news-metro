import test from 'node:test';
import assert from 'node:assert/strict';
import { requestFrameDocument, commitPreviewTopology, requestFrameRoutes } from '../src/lib/map/frameCompiler.js';
import { compileArticleMapPlan, generateFrameRoutes } from '../src/server/news-api.mjs';
import { validateFrameDocument } from '../src/domain/frameTemplates.js';

const articles = Array.from({ length: 4 }, (_, i) => ({
  id: `a${i}`, timestamp: `2026-08-${10 + i}T00:00:00Z`, title: `Report ${i}`,
  embeddingText: `Evidence ${i}`, semanticY: i / 4, text: 'Full body must stay out of the compiler payload',
}));

test('manual framing uses canonical v4 and preserves approved topology through route generation', async () => {
  const context = { scopeArticleIds: articles.map(a => a.id), resolutionZoom: 2 };
  const document = await requestFrameDocument({ articles, context }, async (url, request) => {
    assert.equal(url, '/api/map-plans/compile');
    const body = JSON.parse(request.body);
    assert.equal(body.plan.schemaVersion, 4);
    assert.ok(body.plan.space);
    assert.equal(body.plan.frames.length, 1);
    assert.equal(body.plan.frame, undefined);
    assert.deepEqual(Object.keys(body.articles[0]).sort(), ['embeddingText', 'id', 'semanticY', 'timestamp', 'title']);
    return { ok: true, json: async () => compileArticleMapPlan(body) };
  });
  const preview = [[0, 1], [2], [3]].map((indices, i) => ({
    id: `approved-${i}`, members: indices.map(index => ({ article: articles[index] })),
    center: { x: i * 100, y: i * 20 }, semanticY: i / 3, time: Date.parse(articles[indices[0]].timestamp),
  }));
  const committed = commitPreviewTopology(document, preview, 2.5);
  validateFrameDocument(committed);
  validateFrameDocument(committed.map.frames[0].document);
  assert.deepEqual(committed.frame.stations, committed.map.frames[0].document.frame.stations);
  assert.equal(committed.provenance.mapPlan.space.resolution.zoom, 2.5);
  assert.deepEqual(committed.map.space, committed.provenance.mapPlan.space);
  assert.notDeepEqual(document.frame.stations, committed.frame.stations);
  const routes = [{ key: 'drawn', label: 'Reader route', select: { kind: 'article_ids', articleIds: ['a3', 'a0', 'a2'] }, strategy: { kind: 'article_order', direction: 'ascending', maxStops: 0 } }];
  const routed = await requestFrameRoutes(committed, articles, routes, async (url, request) => {
    assert.equal(url, '/api/frames/routes');
    return { ok: true, json: async () => generateFrameRoutes(JSON.parse(request.body)) };
  });
  assert.deepEqual(routed.frame.stations, committed.frame.stations);
  assert.deepEqual(routed.frame.resolution, committed.frame.resolution);
  assert.deepEqual(routed.frame.tracks[0].stationIds, ['approved-2', 'approved-0', 'approved-1']);
  assert.equal(routed.provenance.mapPlan.frames[0].routes[0].strategy.kind, 'article_order');
  const multi = structuredClone(committed);
  multi.map.frames.push({ ...multi.map.frames[0], key: 'second' });
  assert.throws(() => commitPreviewTopology(multi, preview, 2), /multiple scopes/);
});
