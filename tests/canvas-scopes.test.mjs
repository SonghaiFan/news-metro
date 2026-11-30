import test from 'node:test';
import assert from 'node:assert/strict';
import { compileArticleMapPlan, generateFrameRoutes } from '../src/server/news-api.mjs';
import { editMapScope } from '../src/domain/editMapScope.js';
import { callNewsMapTool } from '../src/server/map-service.mjs';
const articles = Array.from({length: 6}, (_, i) => ({id: `a${i}`, title: `Report ${i}`, timestamp: `2026-08-${10+i}T00:00:00Z`, semanticY: i/6}));
const route = { key: 'route', label: 'Evidence', select: {kind: 'all'}, strategy: {kind: 'chronological', direction: 'ascending', maxStops: 0} };
const plan = {schemaVersion:4,kind:'map_plan',title:'Scope edits',summary:'',coverage:{queries:['energy'],windowDays:30,maxArticles:24},space:{axes:{x:{kind:'published_time',direction:'ascending'},y:{kind:'none'}},resolution:{kind:'fixed',zoom:2},grouping:{kind:'visual_collision',density:'balanced'}},frames:[{key:'first',title:'First',scope:{kind:'article_ids',articleIds:['a0','a1','a2']},routes:[route]},{key:'second',title:'Second',scope:{kind:'article_ids',articleIds:['a2','a3','a4']},routes:[route]}]};

test('canvas scope selection preserves all other scopes and exact shared stations', async () => {
  const original = await compileArticleMapPlan({plan,articles});
  assert.deepEqual(original.map.sharedFrame.frame.scope.articleIds, articles.map(a => a.id));
  const edited = await callNewsMapTool('news_edit_scope', {document: original, frameKey:'first', articleIds:['a1','a2','a5']});
  assert.deepEqual(edited.map.frames[1], original.map.frames[1]);
  assert.deepEqual(edited.map.sharedFrame, original.map.sharedFrame);
  const shared = new Map(original.map.sharedFrame.frame.stations.map(s => [s.id,s]));
  for (const station of edited.frame.stations) assert.deepEqual(station, shared.get(station.id));
  assert.deepEqual(edited.map.frames[0].document.frame.scope.articleIds,['a1','a2','a5']);
  assert.deepEqual(edited.map.frames[0].document.frame.tracks[0].stationIds, original.map.frames[0].document.frame.tracks[0].stationIds.slice(1));
  assert.deepEqual(original.map.frames[0].document.frame.scope.articleIds,['a0','a1','a2']);
  const routed = await generateFrameRoutes({document:edited, frameKey:'first', articles, routes:[{...route,key:'drawn',select:{kind:'article_ids',articleIds:['a5','a2','a1']},strategy:{...route.strategy,kind:'article_order'}}],append:true});
  assert.deepEqual(routed.map.frames[1], original.map.frames[1]);
  assert.deepEqual(routed.frame.stations, edited.frame.stations);
});

test('scope edits reject escaped or partial stations and omit routes with fewer than two stops', async () => {
  const original = await compileArticleMapPlan({plan, articles});
  assert.throws(() => editMapScope({document:original, frameKey:'first', articleIds:['unknown']}), /inside/);
  assert.throws(() => editMapScope({document:original, frameKey:'first', articleIds:[]}), /non-empty/);
  const one = editMapScope({document:original, frameKey:'first', articleIds:['a1']});
  assert.equal(one.map.frames[0].document.frame.tracks.length,0);
  assert.equal(one.provenance.mapPlan.frames[0].routes.length,0);
  assert.deepEqual(one.map.frames[1],original.map.frames[1]);
  const compound = structuredClone(original);
  const shared = compound.map.sharedFrame.frame;
  const first = shared.stations.find(s => s.articleIds.includes('a0'));
  first.articleIds.push('a1');
  shared.stations = shared.stations.filter(s => !s.articleIds.includes('a1') || s === first);
  assert.throws(() => editMapScope({document:compound, frameKey:'first', articleIds:['a0']}), /complete stations/);
});

test('redrawing replaces one route and keeps every other scope and route frozen', async () => {
  const original = await compileArticleMapPlan({plan,articles});
  const added = await generateFrameRoutes({document:original, articles, frameKey:'first', append:true, routes:[{...route,key:'extra'}]});
  const replaced = await generateFrameRoutes({document:added,articles,frameKey:'first',append:true,replaceKey:'route',routes:[{...route,select:{kind:'article_ids',articleIds:['a2','a0']},strategy:{...route.strategy,kind:'article_order'}}]});
  assert.deepEqual(replaced.map.frames[1],added.map.frames[1]);
  assert.deepEqual(replaced.map.frames[0].document.frame.tracks.find(t => t.key === 'extra'),added.map.frames[0].document.frame.tracks.find(t => t.key === 'extra'));
  assert.deepEqual(replaced.frame.stations,added.frame.stations);
  assert.equal(replaced.map.frames[0].document.frame.tracks.length,2);
  await assert.rejects(generateFrameRoutes({document:added,articles,frameKey:'first',append:true,replaceKey:'route',routes:[{...route,select:{kind:'article_ids',articleIds:['a2']}}]}),/two stops/);
});

test('creating a scope reuses frozen stations and leaves existing scopes untouched', async () => {
  for (const sourcePlan of [plan, { ...plan, frames: [plan.frames[0]] }]) {
    const original = await compileArticleMapPlan({ plan: sourcePlan, articles });
    const created = await callNewsMapTool('news_edit_scope', { document: original, frameKey: 'new-scope', title: 'Selected evidence', create: true, articleIds: ['a1','a5'] });
    assert.equal(created.map.frames.length, original.map.frames.length + 1);
    assert.deepEqual(created.map.frames.slice(0,-1), original.map.frames);
    assert.deepEqual(created.map.sharedFrame, original.map.sharedFrame);
    const scope = created.map.frames.at(-1);
    assert.equal(scope.title, 'Selected evidence');
    assert.deepEqual(scope.document.frame.scope.articleIds,['a1','a5']);
    assert.deepEqual(scope.document.frame.tracks,[]);
    assert.deepEqual(scope.document.frame.resolution,original.frame.resolution);
    for (const station of scope.document.frame.stations) assert.deepEqual(station,original.map.sharedFrame.frame.stations.find(s=>s.id===station.id));
    const routed = await generateFrameRoutes({document:created,articles,frameKey:'new-scope',append:true,routes:[route]});
    assert.deepEqual(routed.map.frames.slice(0,-1),original.map.frames);
    assert.equal(routed.map.frames.at(-1).document.frame.tracks.length,1);
    assert.equal(original.map.frames.length, sourcePlan.frames.length);
  }
});

test('new scopes reject duplicate keys, blank names, empty selections and a seventh scope', async () => {
  const original = await compileArticleMapPlan({plan,articles});
  const body = { document: original, frameKey:'new-scope', title:'Evidence', create:true, articleIds:['a0'] };
  assert.throws(()=>editMapScope({...body,frameKey:'first'}),/already exists/);
  assert.throws(()=>editMapScope({...body,title:' '}),/Name/);
  assert.throws(()=>editMapScope({...body,articleIds:[]}),/non-empty/);
  assert.throws(()=>editMapScope({...body,frameKey:'invalid key'}),/valid scope key/);
  let full = original;
  for(let i=0;i<4;i++) full=editMapScope({...body,document:full,frameKey:`scope-${i}`});
  assert.throws(()=>editMapScope({...body,document:full}),/six scopes/);
});

test('renaming and deleting scopes updates schema ownership without changing other scope geometry', async () => {
  const original = await compileArticleMapPlan({plan,articles});
  const renamed = await callNewsMapTool('news_edit_scope', {document:original,frameKey:'first',title:'Renamed'});
  assert.equal(renamed.provenance.mapPlan.frames[0].title,'Renamed');
  assert.equal(renamed.map.frames[0].document.provenance.mapPlan.title,'Renamed');
  assert.deepEqual(renamed.map.frames[1],original.map.frames[1]);
  const removed = await callNewsMapTool('news_edit_scope',{document:renamed,frameKey:'first',remove:true});
  assert.deepEqual(removed.map.frames,[original.map.frames[1]]);
  assert.equal(removed.provenance.mapPlan.frames.length,1);
  assert.ok(removed.frame.tracks.every(track=>track.sourceFrameKey==='second'));
  assert.deepEqual(removed.map.sharedFrame,original.map.sharedFrame);
  assert.throws(()=>editMapScope({document:removed,frameKey:'second',remove:true}),/at least one/);
  assert.throws(()=>editMapScope({document:original,frameKey:'missing',remove:true}),/existing scope/);
  assert.throws(()=>editMapScope({document:original,frameKey:'first',title:' '}),/Name the scope/);
});
