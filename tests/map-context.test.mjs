import test from 'node:test';
import assert from 'node:assert/strict';
import { compileArticleMapPlan, editMapContext, generateFrameRoutes } from '../src/server/news-api.mjs';
import { editMapScope } from '../src/domain/editMapScope.js';
import { contextEditPlan, contextEnvelope } from '../src/domain/mapContext.js';
const articles=[.2,.8,-.3,-.9,.6].map((semanticY,i)=>({id:`a${i}`,title:`Evidence ${i}`,timestamp:`2026-08-${10+i}T00:00:00Z`,semanticY}));
const route={key:'evidence',label:'Evidence',select:{kind:'all'},strategy:{kind:'chronological',direction:'ascending',maxStops:0}};
const plan={schemaVersion:4,kind:'map_plan',title:'Context',summary:'',coverage:{queries:['energy'],windowDays:30,maxArticles:24},space:{axes:{x:{kind:'published_time',direction:'ascending'},y:{kind:'semantic_position'}},resolution:{kind:'fixed',zoom:1},grouping:{kind:'visual_collision',density:'balanced'}},frames:[{key:'first',title:'First',scope:{kind:'article_ids',articleIds:['a0','a1']},routes:[route]},{key:'second',title:'Second',scope:{kind:'article_ids',articleIds:['a2','a3']},routes:[route]}]};

test('context frame encloses all scope articles and changes when scope membership changes',async()=>{
 const document=await compileArticleMapPlan({plan,articles});
 const points=document.frame.projections.map(p=>p.position);
 assert.deepEqual(document.frame.envelope,contextEnvelope(points,1));
 const edited=editMapScope({document,frameKey:'second',articleIds:['a2','a3','a4']});
 assert.ok(edited.frame.envelope.right>document.frame.envelope.right);
 assert.deepEqual(edited.map.sharedFrame.frame.projections,document.map.sharedFrame.frame.projections);
 const routed=await generateFrameRoutes({document:edited,articles,frameKey:'first',routes:[route]});
 assert.deepEqual(routed.frame.envelope,edited.frame.envelope);
});

test('resolution edits preserve exact semantic positions and every stored scope membership',async()=>{
 const document=await compileArticleMapPlan({plan,articles});
 const misleading=articles.map(a=>({...a,semanticY:100}));
 const edited=await editMapContext({document,articles:misleading,resolutionZoom:3});
 assert.deepEqual(edited.map.sharedFrame.frame.projections,document.map.sharedFrame.frame.projections);
 assert.equal(edited.frame.resolution.zoom,3);
 assert.deepEqual(edited.provenance.mapPlan.space.axes,document.provenance.mapPlan.space.axes);
 assert.deepEqual(edited.map.frames.map(e=>e.document.frame.scope.articleIds),document.map.frames.map(e=>e.document.frame.scope.articleIds));
 await assert.rejects(editMapContext({document,articles:articles.slice(1),resolutionZoom:2}),/every stored/);
});

test('semantic edits remap positions, regroup and recalculate the envelope while keeping stored articles',async()=>{
 const document=await compileArticleMapPlan({plan:{...plan,space:{...plan.space,axes:{...plan.space.axes,y:{kind:'none'}}}},articles});
 const edited=await editMapContext({document,articles,semantic:{kind:'semantic_position'}});
 assert.notDeepEqual(edited.frame.projections,document.frame.projections);
 assert.notDeepEqual(edited.frame.stations,document.frame.stations);
 assert.notDeepEqual(edited.frame.envelope,document.frame.envelope);
 assert.equal(edited.frame.resolution.zoom,document.frame.resolution.zoom);
 assert.deepEqual(edited.map.frames.map(e=>e.document.frame.scope.articleIds),document.map.frames.map(e=>e.document.frame.scope.articleIds));
});

test('disabling semantic Y compiles a flat timeline without changing scope membership',async()=>{
 const document=await compileArticleMapPlan({plan,articles});
 const timeline=await editMapContext({document,articles,semantic:{kind:'none'}});
 assert.deepEqual(timeline.frame.axes.y,{kind:'constant',value:0});
 assert.ok(timeline.frame.projections.every(projection=>projection.semanticY===0));
 assert.equal(new Set(timeline.frame.projections.map(projection=>projection.position.y)).size,1);
 assert.deepEqual(timeline.map.frames.map(entry=>entry.document.frame.scope.articleIds),document.map.frames.map(entry=>entry.document.frame.scope.articleIds));
});

test('context edits freeze previously resolved semantic halves into their stored article membership',async()=>{
 const document=await compileArticleMapPlan({plan,articles});
 document.provenance.mapPlan.space.axes.y={kind:'semantic_contrast',upper:'Investment',lower:'Risk'};
 document.provenance.mapPlan.frames[0].scope={kind:'semantic_positive'};
 document.provenance.mapPlan.frames[1].scope={kind:'semantic_negative'};
 const revised=contextEditPlan(document,{semantic:{kind:'semantic_contrast',upper:'Risk',lower:'Investment'}});
 assert.deepEqual(revised.frames.map(f=>f.scope),[{kind:'article_ids',articleIds:['a0','a1']},{kind:'article_ids',articleIds:['a2','a3']}]);
});
