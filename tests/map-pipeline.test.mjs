import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMapPlan } from '../src/domain/mapPlans.js';
import { resolveFrameScope, pointInPolygon } from '../src/domain/frameScope.js';
import { compileArticleMapPlan, generateFrameRoutes, gatherCoverage } from '../src/server/news-api.mjs';
import { suggestMapPlans } from '../src/server/plan-suggestions.mjs';

const articles = Array.from({length: 6}, (_, i) => ({
  id: `a${i}`, timestamp: `2026-08-${String(10 + i).padStart(2, '0')}T00:00:00Z`, title: `Energy policy ${i}`,
  text: `Read evidence ${i}`, embeddingText: `Energy investment evidence ${i}`, semanticY: i / 5,
  content_status: 'ok',
}));
const route = {key:'evidence',label:'Evidence',select:{kind:'all'},strategy:{kind:'chronological',direction:'ascending',maxStops:0}};
const makePlan = (frame = {}) => normalizeMapPlan({
  schemaVersion:3,kind:'map_plan',title:'Evidence map',summary:'Coverage',
  coverage:{queries:['energy policy'],windowDays:30,maxArticles:24},
  frame:{scope:{kind:'article_ids',articleIds:['a1','a2','a3']},resolution:{kind:'fixed',zoom:2},axes:{x:{kind:'published_time',direction:'ascending'},y:{kind:'none'}},grouping:{kind:'visual_collision',density:'balanced',preserveConnections:true},...frame},
  routes:[route],
});

test('explicit scope intersects the human frame and resolution is independent of camera', () => {
  const context=resolveFrameScope(makePlan(),articles,{scopeArticleIds:['a2','a3','a4'],camera:{zoom:8}});
  assert.deepEqual(context.scopeArticleIds,['a2','a3']); assert.equal(context.resolutionZoom,2);
  const current=makePlan({resolution:{kind:'current_frame'}});
  assert.equal(resolveFrameScope(current,articles,{camera:{zoom:8}}).resolutionZoom,1);
  assert.throws(()=>resolveFrameScope(makePlan(),articles,{scopeArticleIds:['a5']}),/no articles in common/);
  assert.throws(()=>resolveFrameScope(makePlan({scope:{kind:'article_ids',articleIds:['invented']}}),articles),/unknown article/);
});

test('compiler and independent route operation cannot escape a frame or regroup it', async () => {
  const plan=makePlan();
  const document=await compileArticleMapPlan({plan,articles,context:{scopeArticleIds:['a2','a3','a4']}});
  assert.deepEqual(document.frame.scope.articleIds,['a2','a3']);
  assert.equal(document.frame.resolution.zoom,2);
  assert.ok(document.frame.stations.every(s=>s.articleIds.every(id=>['a2','a3'].includes(id))));
  const revised=await generateFrameRoutes({document,articles,routes:[{...route,strategy:{...route.strategy,direction:'descending'}}]});
  assert.deepEqual(revised.frame.stations,document.frame.stations);
  assert.deepEqual(revised.frame.scope,document.frame.scope);
  assert.deepEqual(revised.frame.resolution,document.frame.resolution);
  assert.deepEqual(revised.frame.tracks[0].stationIds,[...document.frame.tracks[0].stationIds].reverse());
  const empty=await generateFrameRoutes({document,articles,routes:[{...route,select:{kind:'article_ids',articleIds:['a5']}}]});
  assert.equal(empty.frame.tracks.length,0); assert.equal(empty.provenance.routeWarnings.length,1);
});

test('coverage strategy receives only selected frame stations and rejects escaped solver output', async () => {
  const document=await compileArticleMapPlan({plan:makePlan(),articles});
  const routes=[{...route,strategy:{kind:'coverage_path',direction:'ascending',maxStops:2}}];
  let candidates;
  const dependencies={embeddings:async entries=>({vectors:entries.map(()=>[1,0])}),findPath:(stations)=>{candidates=stations;return {stationIds:stations.map(s=>s.id)}}};
  const result=await generateFrameRoutes({document,articles,routes},dependencies);
  assert.ok(candidates.every(s=>s.articleIds.every(id=>['a1','a2','a3'].includes(id))));
  assert.equal(result.frame.tracks[0].stationIds.length,2);
  await assert.rejects(generateFrameRoutes({document,articles,routes},{...dependencies,findPath:()=>({stationIds:['outside']})}),/outside/);
});

test('gather deduplicates, honors limits, hydrates and reports failed bodies', async () => {
  let active=0,peak=0;
  const gathered=await gatherCoverage({coverage:{queries:['energy','policy'],windowDays:7,maxArticles:5}}, {
    search:async args=>{assert.equal(args.windowDays,7);return {articles:articles.map(a=>({...a,content_status:'preview'})),window:{from:'2026-08-10',to:'2026-08-16'}}},
    hydrate:async ({article})=>{active++;peak=Math.max(peak,active);await Promise.resolve();active--;if(article.id==='a0') throw Error('unavailable');return {...article,content_status:'ok'}},
  });
  assert.equal(gathered.articles.length,4); assert.equal(gathered.failures.length,1);assert.ok(peak<=4);
  assert.match(gathered.articles[0].embeddingText,/Read evidence/);
});

test('gather scans a larger candidate pool to fulfill a full-text article count', async () => {
  const candidates = Array.from({ length: 8 }, (_, index) => ({
    id: `candidate-${index}`,
    title: `Candidate ${index}`,
    content_status: 'preview',
  }));
  const gathered = await gatherCoverage({
    coverage: { queries: ['energy'], windowDays: 7, maxArticles: 3 },
    candidateLimit: 8,
  }, {
    search: async ({ maxArticles }) => {
      assert.equal(maxArticles, 8);
      return { articles: candidates, window: { from: '2026-08-10', to: '2026-08-16' } };
    },
    hydrate: async ({ article }) => article.id === 'candidate-0'
      ? { ...article, content_status: 'unavailable' }
      : { ...article, content_status: 'ok', text: `Readable body ${article.id}`, embeddingText: `Readable body ${article.id}` },
  });
  assert.equal(gathered.searchedCandidates, 8);
  assert.equal(gathered.articles.length, 3);
  assert.deepEqual(gathered.articles.map(({ id }) => id), ['candidate-1', 'candidate-2', 'candidate-3']);
});

test('AI selectively reads fetched bodies before planning and rejects invented ids', async () => {
  const original=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='test-only';
  try {
    const answer={title:'Investment evidence',summary:'Compare investment reports',query:'different search',articleIds:['a1','a2'],resolutionZoom:1.5,density:'balanced',yAxis:{kind:'none',upper:'',lower:'',entities:[]},routes:[{key:'main',label:'Evidence',selectKind:'all',entities:[],articleIds:[],strategy:'chronological',direction:'ascending',maxStops:8}]};
    let calls=0,gathered=false,agentCalls=0;
    const fetchImpl=async (_,request)=>{
      calls++;const payload=JSON.parse(request.body);
      if(!payload.tools)return {ok:true,json:async()=>({output_text:JSON.stringify({queries:['energy policy'],windowDays:30})})};
      assert.ok(gathered);agentCalls++;
      const history=JSON.stringify(payload.input);
      if(payload.tool_choice?.name==='inspect_corpus')return {ok:true,json:async()=>({output:[{type:'function_call',call_id:`inspect-${calls}`,name:'inspect_corpus',arguments:'{}'}]})};
      if(!history.includes('Read evidence 1'))return {ok:true,json:async()=>({output:[{type:'function_call',call_id:`detail-${calls}`,name:'get_article_details',arguments:'{"articleIds":["a1"]}'}]})};
      return {ok:true,json:async()=>({output:[],output_text:JSON.stringify({keywords:['wrong query'],plans:[answer,{...answer,articleIds:['invented','a2']}]})})};
    };
    const result=await suggestMapPlans({question:'What happened in energy policy?'},{fetchImpl,gather:async({coverage})=>{gathered=true;return {coverage,articles,query:'energy policy'}}});
    assert.equal(calls,4);assert.equal(agentCalls,3);assert.equal(result.plans.length,1);assert.equal(result.grounding.rejectedPlans,1);
    assert.deepEqual(result.plans[0].plan.coverage.queries,['energy policy']);
    assert.deepEqual(result.coverageResult.articles,articles);
    assert.deepEqual(result.curation,{added:[],hidden:[],searches:[]});
    assert.equal(result.plans[0].preview.routeCount,1);
    await assert.rejects(suggestMapPlans({question:'Energy evidence',coverage:{queries:['energy policy'],windowDays:30,maxArticles:24}}, {
      fetchImpl,gather:async({coverage})=>({coverage,articles}),compile:async()=>({frame:{tracks:[],stations:[]}}),
    }),/No valid map/);
  } finally {if(original===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=original;}
});

test('lasso supports concave regions and boundary inclusion', () => {
  const polygon=[{x:0,y:0},{x:4,y:0},{x:4,y:1},{x:1,y:1},{x:1,y:4},{x:0,y:4}];
  assert.equal(pointInPolygon({x:.5,y:3},polygon),true);
  assert.equal(pointInPolygon({x:3,y:3},polygon),false);
  assert.equal(pointInPolygon({x:0,y:2},polygon),true);
  assert.equal(pointInPolygon({x:1,y:1},[]),false);
});

test('evidence ids narrow an entity selector instead of being ignored', async () => {
  const document=await compileArticleMapPlan({plan:makePlan(),articles});
  const result=await generateFrameRoutes({document,articles,routes:[{...route,select:{kind:'mentions_entities',entities:['Energy'],articleIds:['a1','a3']}}]});
  const included=result.frame.tracks.flatMap(t=>t.stationIds).flatMap(id=>result.frame.stations.find(s=>s.id===id).articleIds);
  assert.deepEqual(included,['a1','a3']);
});
