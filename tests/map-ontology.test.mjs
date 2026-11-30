import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMapPlan, toMultiFramePlan, planRoutes, AI_MULTI_FRAME_RESPONSE_SCHEMA } from '../src/domain/mapPlans.js';
import { compileArticleMapPlan, generateFrameRoutes } from '../src/server/news-api.mjs';
import { suggestMapPlans } from '../src/server/plan-suggestions.mjs';
import { generateNewsMap, NEWS_MAP_TOOLS } from '../src/server/map-service.mjs';
import { presetCatalog } from '../src/lib/plans/presetCatalog.js';
import { partitionFrameSpace, composeFrameDocuments } from '../src/domain/composeFrames.js';

const articles = Array.from({length:6},(_,i)=>({id:`a${i}`,title:`Energy report ${i}`,timestamp:`2026-08-${10+i}T00:00:00Z`,text:`Full reporting body ${i}`,embeddingText:`Reporting ${i}`,content_status:'ok',semanticY:(i-2.5)/3}));
const route={key:'main',label:'Evidence',select:{kind:'all'},strategy:{kind:'chronological',direction:'ascending',maxStops:0}};
const makePlan=()=>normalizeMapPlan({schemaVersion:4,kind:'map_plan',title:'Two frames',summary:'Compare evidence',coverage:{queries:['energy'],windowDays:30,maxArticles:24},space:{axes:{x:{kind:'published_time',direction:'ascending'},y:{kind:'none'}},resolution:{kind:'fixed',zoom:2},grouping:{kind:'visual_collision',density:'balanced'}},frames:[{key:'first',title:'First',scope:{kind:'article_ids',articleIds:['a0','a1','a2']},routes:[route]},{key:'second',title:'Second',scope:{kind:'article_ids',articleIds:['a2','a3','a4']},routes:[route]}]});

test('multi-frame compilation preserves overlap, route ownership and shared positions',async()=>{
  const document=await compileArticleMapPlan({plan:makePlan(),articles});
  assert.equal(document.map.frames.length,2);assert.equal(document.frame.tracks.length,2);
  assert.equal(document.frame.stations.flatMap(s=>s.articleIds).length,5);
  const [a,b]=document.map.frames.map(({document})=>document.frame);
  const overlapA=a.stations.find(s=>s.articleIds.includes('a2')),overlapB=b.stations.find(s=>s.articleIds.includes('a2'));
  assert.deepEqual(overlapA,overlapB);
  for(const {key,document:child} of document.map.frames){
    assert.deepEqual(child.frame.resolution,document.frame.resolution);
    const ids=new Set(child.frame.stations.map(s=>s.id));
    assert.ok(document.frame.tracks.filter(t=>t.sourceFrameKey===key).every(t=>t.stationIds.every(id=>ids.has(id))));
  }
  await assert.rejects(generateFrameRoutes({document,articles,routes:[route]}),/frameKey/);
  const edited=await generateFrameRoutes({document,articles,frameKey:'first',routes:[{...route,strategy:{...route.strategy,direction:'descending'}}]});
  assert.deepEqual(edited.map.frames[1],document.map.frames[1]);
  assert.deepEqual(edited.frame.stations,document.frame.stations);
  assert.deepEqual(edited.map.frames[0].document.frame.tracks[0].stationIds,[...a.tracks[0].stationIds].reverse());
});

test('shared grouping partitions at scope boundaries without duplicate article membership',async()=>{
  const base=await compileArticleMapPlan({plan:{schemaVersion:3,kind:'map_plan',title:'Base',summary:'',coverage:makePlan().coverage,frame:{...makePlan().space,scope:{kind:'current_frame'}},routes:[]},articles});
  base.frame.stations=[{...base.frame.stations[0],id:'compound',articleIds:articles.map(a=>a.id)}];
  const definitions=makePlan().frames;
  const entries=partitionFrameSpace(base,definitions,definitions.map(f=>new Set(f.scope.articleIds)));
  assert.equal(entries[0].document.frame.stations.length,2);
  assert.deepEqual(entries[0].document.frame.stations.flatMap(s=>s.articleIds).sort(),['a0','a1','a2']);
  assert.deepEqual(entries[1].document.frame.stations.flatMap(s=>s.articleIds).sort(),['a2','a3','a4']);
});

test('ontology validates scope semantics, frame keys and finder modules',()=>{
  const plan=makePlan();
  assert.throws(()=>normalizeMapPlan({...plan,frames:[plan.frames[0],plan.frames[0]]}),/unique/);
  assert.throws(()=>normalizeMapPlan({...plan,frames:[{...plan.frames[0],scope:{kind:'semantic_positive'}}]}),/semantic_contrast/);
  assert.throws(()=>normalizeMapPlan({...plan,frames:[{...plan.frames[0],routes:[{...route,strategy:{...route.strategy,kind:'invented'}}]}]}),/Unsupported route/);
  assert.equal(presetCatalog().all.length,0);
});

test('loaded evidence uses agent tools, never searches again and preserves keywords',async()=>{
  const old=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='test-only';
  try {
    let calls=0;
    const answer={title:'Read the investment evidence',summary:'Reports cover energy investment',query:'do not change search',resolutionZoom:2,density:'balanced',yAxis:{kind:'none',upper:'',lower:'',entities:[]},frames:makePlan().frames.map(f=>({key:f.key,title:f.title,scopeKind:'article_ids',articleIds:f.scope.articleIds,routes:[{key:'main',label:'Evidence',selectKind:'all',entities:[],articleIds:[],strategy:'chronological',direction:'ascending',maxStops:0}]}))};
    const fetchImpl=async(_,request)=>{
      calls++;const payload=JSON.parse(request.body);const history=JSON.stringify(payload.input);
      if(calls===1){assert.equal(payload.tool_choice.name,'inspect_corpus');assert.doesNotMatch(request.body,/Full reporting body/);return{ok:true,json:async()=>({output:[{type:'function_call',call_id:'inspect-1',name:'inspect_corpus',arguments:'{}'}]})};}
      if(calls===2){assert.match(history,/Energy report 0/);assert.doesNotMatch(history,/Full reporting body/);return{ok:true,json:async()=>({output:[{type:'function_call',call_id:'detail-1',name:'get_article_details',arguments:'{"articleIds":["a0"]}'}]})};}
      assert.match(history,/Full reporting body 0/);return{ok:true,json:async()=>({output:[],output_text:JSON.stringify({keywords:['different'],plans:[answer]})})};
    };
    const result=await suggestMapPlans({keywords:'energy',articles},{gather:()=>{throw Error('must reuse evidence')},fetchImpl});
    assert.equal(calls,3);assert.equal(result.grounding.agentToolCalls,2);assert.equal(result.plans[0].plan.coverage.queries[0],'energy');
    assert.equal(result.plans[0].document.map.frames.length,2);assert.equal(planRoutes(result.plans[0].plan).length,2);
    await assert.rejects(suggestMapPlans({keywords:'energy',articles:[{...articles[0],content_status:'loading'},articles[1]]}),/finished loading/);
    assert.ok(AI_MULTI_FRAME_RESPONSE_SCHEMA.properties.plans.items.properties.frames);
  } finally { if(old===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=old; }
});

test('headless keywords-to-graph composes the same gather and suggestion services',async()=>{
  let searched;
  const graph={frame:{id:'compiled'}};
  const result=await generateNewsMap({keywords:'energy',maxArticles:6},{gather:async({coverage})=>{searched=coverage;return{articles}},suggest:async body=>{assert.equal(body.articles,articles);assert.equal(body.keywords,'energy');return{grounding:{articleCount:6},plans:[{key:'one',plan:makePlan(),document:graph,preview:{routeCount:2}}]}}});
  assert.deepEqual(searched.queries,['energy']);assert.equal(result.options[0].document,graph);
  assert.ok(NEWS_MAP_TOOLS.some(t=>t.name==='news_generate_map'));
});

test('a drawn route uses the same frozen-frame API and retains user travel order',async()=>{
  const document=await compileArticleMapPlan({plan:makePlan(),articles});
  const drawn={key:'drawn',label:'My order',select:{kind:'article_ids',articleIds:['a2','a0','a1']},strategy:{kind:'article_order',direction:'ascending',maxStops:0}};
  const result=await generateFrameRoutes({document,articles,frameKey:'first',append:true,routes:[drawn]});
  const child=result.map.frames[0].document.frame;
  assert.equal(child.tracks.length,2);
  const byId=new Map(child.stations.map(s=>[s.id,s]));
  assert.deepEqual(child.tracks[1].stationIds.flatMap(id=>byId.get(id).articleIds),['a2','a0','a1']);
  assert.deepEqual(result.map.frames[1],document.map.frames[1]);
  assert.equal(result.provenance.mapPlan.frames[0].routes[1].strategy.kind,'article_order');
  await assert.rejects(generateFrameRoutes({document:result,articles,frameKey:'first',append:true,routes:[drawn]}),/unique/);
});


test('route edits reject incompatible scopes and conflicting overlap geometry', async () => {
  const document = await compileArticleMapPlan({ plan: makePlan(), articles });
  for (const mutate of [
    frame => { frame.resolution.zoom = 4; },
    frame => { frame.axes.y.kind = 'semantic_position'; },
    frame => { frame.stations.find(s => s.articleIds.includes('a2')).position.x += 10; },
    frame => { frame.projections.find(p => p.articleId === 'a2').position.x += 10; },
  ]) {
    const changed = structuredClone(document);
    mutate(changed.map.frames[1].document.frame);
    assert.throws(() => composeFrameDocuments(changed, changed.map.frames, makePlan()), /share/);
    await assert.rejects(generateFrameRoutes({ document: changed, articles, frameKey: 'first', routes: [route] }), /share/);
  }
});
