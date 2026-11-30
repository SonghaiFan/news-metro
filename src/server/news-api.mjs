import { contextEditPlan, frameEnvelope } from "../domain/mapContext.js";
import { partitionFrameSpace, composeFrameDocuments, sharedFrameStations } from "../domain/composeFrames.js";
import { runRouteFinder } from "./route-finders.mjs";
import { ROUTE_FINDER_DEFINITIONS } from "../domain/routeFinders.js";
import { resolveFrameScope } from "../domain/frameScope.js";
import { normalizeRoute } from "../domain/mapPlans.js";
import { fetchArticleContent, readCachedArticlePreview } from "./article-content.mjs";
import { fetchGoogleNewsRss } from "./google-news-rss.mjs";
import { createEmbeddings, projectAgainstAnchors } from "./semantic-axis.mjs";
import { projectArticlesByText } from "./semantic-projection.mjs";
import { findLongestStationPath } from "./station-path.mjs";
import { compactEmbedding } from "./editorial-signal.mjs";
import { createHash } from "node:crypto";
import {
  compileFrameRecipe,
  compileFrameTemplate,
  inferFrameEntities,
  validateFrameDocument,
} from "../domain/frameTemplates.js";
import {
  MAP_CAPABILITIES,
  MAP_PLAN_JSON_SCHEMA,
  mapPlanRecipe,
  normalizeMapPlan,
  validateMapPlan,
} from "../domain/mapPlans.js";
import { MAP_PLAN_EXAMPLES } from "../domain/mapPlanExamples.js";
import { selectDataInkResolution } from "../domain/dataInkResolution.js";

const runtimeEmbeddingCache = new Map();
const MAX_FULL_TEXT_CANDIDATES = 320;
const FULL_TEXT_SEARCH_TIMEOUT_MS = 3 * 60 * 1_000;

export function health() {
  const embeddingsReady = Boolean(process.env.OPENAI_API_KEY);
  return {
    status: "ok",
    retrieval: "ready",
    embeddings: embeddingsReady ? "ready" : "unavailable",
  };
}

export function availableMapCapabilities() {
  return {
    ...structuredClone(MAP_CAPABILITIES),
    routeFinders: ROUTE_FINDER_DEFINITIONS,
    operations: {
      generate: { method: "POST", path: "/api/maps/generate" },
      gather: { method: "POST", path: "/api/coverage/gather" },
      suggest: { method: "POST", path: "/api/plans/suggest" },
      routes: { method: "POST", path: "/api/frames/routes" },
      editContext: { method: "POST", path: "/api/maps/context" },
      editScope: { method: "POST", path: "/api/maps/scope" },
      validate: { method: "POST", path: "/api/map-plans/validate" },
      compile: { method: "POST", path: "/api/map-plans/compile" },
    },
    examples: structuredClone(MAP_PLAN_EXAMPLES),
    planSchema: structuredClone(MAP_PLAN_JSON_SCHEMA),
  };
}

export function validateArticleMapPlan(body) {
  return validateMapPlan(body?.plan ?? body);
}

function reidentifyMapDocument(document, plan) {
  const digest = createHash("sha256").update(JSON.stringify({
    corpus: document.frame.corpus.revision,
    scope: document.frame.scope.articleIds,
    resolution: document.frame.resolution,
    stations: document.frame.stations,
    plan,
    routes: document.frame.tracks.map(({ key, stationIds }) => ({ key, stationIds })),
  })).digest("hex").slice(0, 12);
  const frameId = `frame-${digest}`;
  document.frame.id = frameId;
  document.frame.tracks = document.frame.tracks.map((route) => ({
    ...route,
    id: `${frameId}:${route.key}`,
    frameId,
  }));
  return validateFrameDocument(document);
}

export async function compileArticleMapPlan(body, { frozenSemantics = null } = {}) {
  const normalized = normalizeMapPlan(body?.plan);
  if (normalized.frames) return compileMultiFrameMap({ ...body, plan: normalized }, { frozenSemantics });
  const { plan, recipe, parameters, context: planContext } = mapPlanRecipe(body?.plan);
  const context = resolveFrameScope(plan, body?.articles, body?.context);
  const scopeIds = context.scopeArticleIds ? new Set(context.scopeArticleIds.map(String)) : null;
  let scopedArticles = (body?.articles ?? []).filter(({ id }) => !scopeIds || scopeIds.has(String(id)));
  const yAxis = plan.frame.axes.y;
  let resolvedEntities = yAxis.entities;
  if (frozenSemantics) {
    const positions = new Map(frozenSemantics.map(p => [p.articleId, p.semanticY]));
    if (scopedArticles.some(article => !positions.has(article.id))) throw new Error('Coverage differs from the stored context.');
    scopedArticles = scopedArticles.map(article => ({ ...article, semanticY: positions.get(article.id) }));
    if (yAxis.kind === "entity_contrast" && !resolvedEntities.length) resolvedEntities = inferFrameEntities(scopedArticles);
  } else if (yAxis.kind === "entity_contrast") {
    if (!resolvedEntities.length) resolvedEntities = inferFrameEntities(scopedArticles);
    const projected = await applySemanticAxis({
      articles: scopedArticles,
      upperAnchor: resolvedEntities[0],
      lowerAnchor: resolvedEntities[1],
    });
    const projectionById = new Map(projected.articles.map((article) => [article.id, article]));
    scopedArticles = body.articles.map((article) => projectionById.get(article.id) ?? article);
  } else if (yAxis.kind === "semantic_contrast") {
    const projected = await applySemanticAxis({
      articles: scopedArticles,
      upperAnchor: yAxis.upper,
      lowerAnchor: yAxis.lower,
      upperArticleId: yAxis.upperArticleId,
      lowerArticleId: yAxis.lowerArticleId,
    });
    const projectionById = new Map(projected.articles.map((article) => [article.id, article]));
    scopedArticles = body.articles.map((article) => projectionById.get(article.id) ?? article);
  } else {
    scopedArticles = body?.articles ?? [];
  }

  const compilationContext = {
    ...context,
    ...planContext,
    ...(resolvedEntities.length ? { entities: resolvedEntities } : {}),
  };
  const identity = { id: "map-plan", version: plan.schemaVersion, name: plan.title };
  const compileAtResolution = (resolutionZoom) => compileFrameRecipe({
    articles: scopedArticles, recipe, parameters,
    context: { ...compilationContext, resolutionZoom }, identity,
  });
  const adaptiveResolution = plan.frame.resolution.kind === "adaptive"
    ? selectDataInkResolution({
      startZoom: compilationContext.resolutionZoom,
      buildFrame: (resolutionZoom) => compileAtResolution(resolutionZoom).frame,
    })
    : null;
  const document = compileAtResolution(adaptiveResolution?.zoom ?? compilationContext.resolutionZoom);

  const routed = await generateFrameRoutes({ document, articles: scopedArticles, routes: plan.routes });
  document.frame.tracks = routed.frame.tracks;
  document.provenance.routeWarnings = routed.provenance.routeWarnings;
  // Reprojecting Y can move the selected articles beyond the old crop camera.
  // Fit the same membership after projection; never recover visibility by widening scope.
  const camera = document.presentation.camera;
  const positions = document.frame.stations.map(({ position }) => position);
  const xs = positions.map(({ x }) => x), ys = positions.map(({ y }) => y);
  const viewport = camera?.viewport ?? { width: 1000, height: 700 };
  if (!context.preserveCamera) document.presentation.camera = {
    center: { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 },
    zoom: Math.max(0.1, Math.min(12, viewport.width / (Math.max(...xs) - Math.min(...xs) + 80), viewport.height / (Math.max(...ys) - Math.min(...ys) + 80))),
    viewport,
  };
  const resolvedPlan = adaptiveResolution
    ? { ...plan, frame: { ...plan.frame, resolution: { kind: "fixed", zoom: adaptiveResolution.zoom } } }
    : plan;
  document.provenance.mapPlan = resolvedPlan;
  if (adaptiveResolution) document.provenance.dataInk = adaptiveResolution;
  document.frame.envelope = frameEnvelope(document.frame);
  return reidentifyMapDocument(document, resolvedPlan);
}

export async function compileArticleFrame(body) {
  return compileFrameTemplate(body);
}

async function articleEmbeddings(articleEntries) {
  const vectors = Array(articleEntries.length).fill(null);
  const missing = [];
  let cachedCount = 0;
  await Promise.all(articleEntries.map(async ([id, text], index) => {
    const cacheKey = `${id}\u0000${text}`;
    const cached = runtimeEmbeddingCache.get(cacheKey);
    if (cached) {
      vectors[index] = cached;
      runtimeEmbeddingCache.set(cacheKey, cached);
      cachedCount += 1;
    } else {
      missing.push({ cacheKey, index, text });
    }
  }));
  if (missing.length) {
    const created = await createEmbeddings(missing.map(({ text }) => text));
    missing.forEach(({ cacheKey, index }, createdIndex) => {
      vectors[index] = created[createdIndex];
      runtimeEmbeddingCache.set(cacheKey, created[createdIndex]);
    });
  }
  return { vectors, cachedCount, createdCount: missing.length };
}

function dateChunks(from, to, count) {
  const start = Date.parse(`${from}T00:00:00.000Z`);
  const end = Date.parse(`${to}T00:00:00.000Z`);
  const days = Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
  const chunkCount = Math.min(count, days);
  return Array.from({ length: chunkCount }, (_, index) => {
    const latestOffset = Math.floor(index * days / chunkCount);
    const earliestOffset = Math.floor((index + 1) * days / chunkCount) - 1;
    const chunkEnd = new Date(end - latestOffset * 86_400_000).toISOString().slice(0, 10);
    const chunkStart = new Date(end - Math.max(latestOffset, earliestOffset) * 86_400_000).toISOString().slice(0, 10);
    return { from: chunkStart, to: chunkEnd };
  });
}

async function fetchRssCandidatePool({ query, from, to, limit }) {
  const candidates = new Map();
  const chunks = dateChunks(from, to, Math.ceil(limit / 100));
  for (const chunk of chunks) {
    if (candidates.size >= limit) break;
    const articles = await fetchGoogleNewsRss({
      query,
      from: chunk.from,
      to: chunk.to,
      limit: Math.min(100, limit - candidates.size),
    });
    articles.forEach((article) => candidates.set(article.id, article));
  }
  return [...candidates.values()].sort((first, second) => Date.parse(second.timestamp) - Date.parse(first.timestamp));
}

async function searchArticlePreviews(body, { candidatePool = false } = {}) {
  if (!body?.query?.trim()) throw new Error("A news keyword is required.");
  const query = body.query.trim();
  const windowDays = body.windowDays ?? 30;
  const maxArticles = body.maxArticles ?? 80;
  if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 365) throw new Error("windowDays must be between 1 and 365.");
  const maximum = candidatePool ? MAX_FULL_TEXT_CANDIDATES : 80;
  if (!Number.isInteger(maxArticles) || maxArticles < 2 || maxArticles > maximum) throw new Error(`maxArticles must be between 2 and ${maximum}.`);
  const to = new Date().toISOString().slice(0, 10);
  const fromDate = new Date(`${to}T00:00:00.000Z`);
  fromDate.setUTCDate(fromDate.getUTCDate() - (windowDays - 1));
  const from = fromDate.toISOString().slice(0, 10);
  const rssArticles = candidatePool
    ? await fetchRssCandidatePool({ query, from, to, limit: maxArticles })
    : await fetchGoogleNewsRss({ query, from, to, limit: maxArticles });
  const projected = projectArticlesByText(rssArticles).map((article) => ({ ...article, search_query: query }));
  // Stories fetched on an earlier visit come back as previews (cover, status,
  // excerpt) so the edition composes at once without a single extra
  // publisher request. Full text and the rest hydrate lazily as before.
  const articles = await Promise.all(projected.map(async (article) =>
    (await readCachedArticlePreview(article)) ?? article));
  return {
    query,
    window: { from, to },
    articles,
  };
}

export async function searchArticles(body, { onArticle = null } = {}) {
  if (!body?.fullTextOnly) return searchArticlePreviews(body);
  if (!body?.query?.trim()) throw new Error("A news keyword is required.");
  const query = body.query.trim();
  const windowDays = body.windowDays ?? 30;
  const maxArticles = body.maxArticles ?? 80;
  if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 365) throw new Error("windowDays must be between 1 and 365.");
  if (!Number.isInteger(maxArticles) || maxArticles < 2 || maxArticles > 80) throw new Error("maxArticles must be between 2 and 80.");

  // Google RSS can return candidates whose publishers do not expose a
  // readable article. Search the complete bounded candidate pool first, then
  // keep only successful bodies. This avoids quietly filling the edition with
  // unavailable cards when the reader explicitly asks for full text.
  const candidateLimit = Math.min(MAX_FULL_TEXT_CANDIDATES, Math.max(80, maxArticles * 4));
  const gathered = await gatherCoverage({
    coverage: { queries: [query], windowDays, maxArticles },
    candidateLimit,
    deadlineAt: Date.now() + FULL_TEXT_SEARCH_TIMEOUT_MS,
  }, { search: (request) => searchArticlePreviews(request, { candidatePool: true }), onArticle });
  if (gathered.articles.length < maxArticles) {
    throw new Error(`Only ${gathered.articles.length} readable articles were available from ${gathered.searchedCandidates} matching results. Try a broader topic, a longer time range, or turn off Full text only.`);
  }
  return { ...gathered, fullTextOnly: true };
}

export async function loadArticleContent(body) {
  if (!body?.article?.rss_url && !body?.article?.resolved_url && !body?.article?.full_text_url) {
    throw new Error("An article URL is required.");
  }
  return fetchArticleContent(body.article);
}

export async function applySemanticAxis(body) {
  const lowerAnchor = String(body?.lowerAnchor ?? "").trim();
  const upperAnchor = String(body?.upperAnchor ?? "").trim();
  const lowerArticleId = String(body?.lowerArticleId ?? "").trim();
  const upperArticleId = String(body?.upperArticleId ?? "").trim();
  if (!Array.isArray(body?.articles) || !body.articles.length) {
    throw new Error("Articles are required to apply a semantic axis.");
  }
  if ((!lowerAnchor && !lowerArticleId) && (!upperAnchor && !upperArticleId)) {
    throw new Error("At least one semantic axis anchor is required.");
  }
  const articleTexts = body.articles.map((article) => String(article.embeddingText ?? "").trim());
  if (articleTexts.some((text) => !text)) throw new Error("Every article needs embedding text.");
  const articleEntries = body.articles.map((article, index) => [String(article.id ?? `axis-article-${index}`), articleTexts[index]]);
  const articleIndexById = new Map(articleEntries.map(([id], index) => [id, index]));
  if (lowerArticleId && !articleIndexById.has(lowerArticleId)) {
    throw new Error("The lower semantic pole references an unknown article.");
  }
  if (upperArticleId && !articleIndexById.has(upperArticleId)) {
    throw new Error("The upper semantic pole references an unknown article.");
  }
  const textAnchorInputs = [];
  if (!lowerArticleId && lowerAnchor) textAnchorInputs.push(lowerAnchor);
  if (!upperArticleId && upperAnchor) textAnchorInputs.push(upperAnchor);
  const [articleEmbeddingResult, textAnchorVectors] = await Promise.all([
    articleEmbeddings(articleEntries),
    textAnchorInputs.length ? createEmbeddings(textAnchorInputs) : Promise.resolve([]),
  ]);
  let textAnchorIndex = 0;
  const lowerEmbedding = lowerArticleId
    ? articleEmbeddingResult.vectors[articleIndexById.get(lowerArticleId)]
    : lowerAnchor
      ? textAnchorVectors[textAnchorIndex++]
      : null;
  const upperEmbedding = upperArticleId
    ? articleEmbeddingResult.vectors[articleIndexById.get(upperArticleId)]
    : upperAnchor
      ? textAnchorVectors[textAnchorIndex]
      : null;
  const positions = projectAgainstAnchors(
    articleEmbeddingResult.vectors,
    lowerEmbedding,
    upperEmbedding,
  );
  return {
    articles: body.articles.map((article, index) => ({
      ...article,
      ...positions[index],
      editorialVector: compactEmbedding(articleEmbeddingResult.vectors[index]),
    })),
  };
}

export async function findArticlePath(body) {
  if (!Array.isArray(body?.stations) || body.stations.length < 2) throw new Error("At least two displayed stations are required to find a path.");
  const maxRoutes = body.maxRoutes ?? 1;
  if (!Number.isInteger(maxRoutes) || maxRoutes < 1 || maxRoutes > 6) {
    throw new Error("maxRoutes must be an integer between 1 and 6.");
  }
  const articleById = new Map();
  const stations = body.stations.map((station) => {
    if (!station?.id || !Number.isFinite(station.time) || !Array.isArray(station.articles) || !station.articles.length) {
      throw new Error("Every displayed station needs an id, time, and member articles.");
    }
    const articleIds = station.articles.map((article) => {
      const id = String(article?.id ?? "").trim();
      const embeddingText = String(article?.embeddingText ?? "").trim();
      if (!id || !embeddingText) throw new Error("Every station article needs an id and embedding text.");
      articleById.set(id, embeddingText);
      return id;
    });
    return { id: station.id, time: station.time, articleIds };
  });
  const articleEntries = [...articleById.entries()];
  const stationIds = new Set(stations.map(({ id }) => id));
  const connections = (body.connections ?? []).map((connection) => {
    const source = String(connection?.source ?? "").trim();
    const target = String(connection?.target ?? "").trim();
    if (!source || !target || source === target || !stationIds.has(source) || !stationIds.has(target)) {
      throw new Error("Every connection must reference two different stations in the current frame.");
    }
    return { source, target };
  });
  const embeddingResult = await articleEmbeddings(articleEntries);
  const embeddingsByArticleId = new Map(articleEntries.map(([id], index) => [id, embeddingResult.vectors[index]]));
  const result = findLongestStationPath(stations, embeddingsByArticleId, { maxRoutes, connections });
  console.log("[news_metro] " + JSON.stringify({
    event: "station_path_found",
    station_count: stations.length,
    connection_count: connections.length,
    compound_station_count: result.diagnostics.compoundStationCount,
    article_count: articleEntries.length,
    cached_embedding_count: embeddingResult.cachedCount,
    created_embedding_count: embeddingResult.createdCount,
    path_station_count: result.stationIds.length,
    route_count: result.mapScore.routeCount,
    map_connectivity: result.mapScore.connectivity,
    map_coverage: result.mapScore.coverage,
    path_coverage: result.score?.coverage ?? 0,
    path_weakest_coherence: result.score?.weakestCoherence ?? 0,
    coherence_floor: result.diagnostics.coherenceFloor,
    candidate_count: result.diagnostics.candidateCount,
  }));
  return result;
}

/** Route generation is a separate operation on an already committed frame.
 * Human Connect actions and AI/preset compilation call this exact function.
 */
export async function generateFrameRoutes(body, { embeddings = articleEmbeddings, findPath = findLongestStationPath } = {}) {
  const document = structuredClone(validateFrameDocument(body?.document));
  if (document.map) {
    const entries = document.map.frames;
    const key = body.frameKey ?? (entries.length === 1 ? entries[0].key : null);
    const entry = entries.find((frame) => frame.key === key);
    if (!entry) throw new Error("Supply an existing frameKey when generating routes in a multi-frame map.");
    entry.document = await generateFrameRoutes({ ...body, document: entry.document }, { embeddings, findPath });
    const plan = normalizeMapPlan(document.provenance.mapPlan);
    plan.frames = plan.frames.map((frame) => frame.key === key ? { ...frame, routes: (body.append ? [...frame.routes.filter(route => route.key !== body.replaceKey), ...body.routes] : body.routes).map(normalizeRoute) } : frame);
    return composeFrameDocuments(document, entries, plan);
  }
  if (!Array.isArray(body.routes) || body.routes.length > 6) throw new Error("Supply at most six route definitions.");
  const routes = body.routes.map(normalizeRoute);
  if (body.replaceKey) {
    if (!body.append || routes.length !== 1 || routes[0].key !== body.replaceKey || !document.frame.tracks.some(track => track.key === body.replaceKey)) {
      throw new Error("Redraw must replace exactly one existing route with the same key.");
    }
    document.frame.tracks = document.frame.tracks.filter(track => track.key !== body.replaceKey);
    if (document.provenance.mapPlan) document.provenance.mapPlan.routes = document.provenance.mapPlan.routes.filter(route => route.key !== body.replaceKey);
  }
  if (body.append && document.frame.tracks.length + routes.length > 6) throw new Error("A frame supports at most six routes.");
  if (body.append && routes.some((route) => document.frame.tracks.some((track) => track.key === route.key))) throw new Error("Route keys must be unique.");
  if (new Set(routes.map(({ key }) => key)).size !== routes.length) throw new Error("Route keys must be unique.");
  const frame = document.frame;
  const articleById = new Map((body.articles ?? []).map((article) => [article.id, article]));
  const warnings = [];
  const tracks = [];
  for (const route of routes) {
    const select = route.select;
    if (select.kind.startsWith("semantic_") && frame.axes.y.kind !== "semantic_contrast") throw new Error("Semantic-side selectors require a semantic contrast frame.");
    const entities = select.entities.length ? select.entities : [frame.axes.y.upper, frame.axes.y.lower].filter(Boolean);
    if (select.kind === "mentions_entities" && !entities.length) throw new Error("Entity selection needs named entities.");
    const wanted = new Set(select.articleIds);
    for (const id of wanted) if (!frame.corpus.articleIds.includes(id)) throw new Error(`Route selection references unknown article ${id}.`);
    const stations = frame.stations.filter((station) => {
      if (wanted.size && !station.articleIds.some((id) => wanted.has(id))) return false;
      if (select.kind === "all") return true;
      if (select.kind === "article_ids") return station.articleIds.some((id) => wanted.has(id));
      if (select.kind === "semantic_positive") return station.semanticY >= 0;
      if (select.kind === "semantic_negative") return station.semanticY < 0;
      return station.articleIds.some((id) => {
        const article = articleById.get(id);
        if (!article) throw new Error(`Coverage is missing frame article ${id}.`);
        const text = `${article.title ?? ""} ${article.embeddingText ?? ""}`.toLocaleLowerCase();
        return entities.some((entity) => text.includes(entity.toLocaleLowerCase()));
      });
    }).sort((a, b) => a.timeMs - b.timeMs || a.id.localeCompare(b.id));
    let stationIds = await runRouteFinder(route.strategy.kind, {
      stations, articles: articleById, selector: route.select, strategy: route.strategy, embeddings, findPath,
    });
    const allowed = new Set(stations.map(({ id }) => id));
    if (!Array.isArray(stationIds) || new Set(stationIds).size !== stationIds.length || stationIds.some((id) => !allowed.has(id))) throw new Error("Route generator returned a station outside its frame selection.");
    if (route.strategy.direction === "descending") stationIds = [...stationIds].reverse();
    if (route.strategy.maxStops) stationIds = stationIds.slice(0, route.strategy.maxStops);
    if (stationIds.length < 2) { warnings.push(`${route.label}: fewer than two matching stations inside the frame.`); continue; }
    tracks.push({ ...route, id: `${frame.id}:${route.key}`, frameId: frame.id, stationIds });
  }
  document.frame.tracks = body.append ? [...document.frame.tracks, ...tracks] : tracks;
  if (document.provenance.mapPlan && !document.provenance.mapPlan.frames) document.provenance.mapPlan.routes = document.frame.tracks.map(({ key, label, select, strategy }) => ({ key, label, select, strategy }));
  if (body.replaceKey && !tracks.some(track => track.key === body.replaceKey)) throw new Error("The replacement route needs at least two stops.");
  document.provenance.routeWarnings = warnings;
  return validateFrameDocument(document);
}

/** Shared search + hydration stage, with bounded publisher concurrency. */
export async function gatherCoverage(body, { search = searchArticles, hydrate = loadArticleContent, onArticle = null } = {}) {
  const coverage = body?.coverage;
  if (!coverage || !Array.isArray(coverage.queries) || !coverage.queries.length || coverage.queries.length > 3
    || coverage.queries.some((q) => typeof q !== "string" || !q.trim() || q.length > 80)) throw new Error("Coverage needs one to three queries of at most 80 characters.");
  const windowDays = coverage.windowDays ?? 30, maxArticles = coverage.maxArticles ?? 80;
  if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 365 || !Number.isInteger(maxArticles) || maxArticles < 2 || maxArticles > 80) throw new Error("Invalid coverage window or article limit.");
  const candidateLimit = body.candidateLimit ?? maxArticles;
  if (!Number.isInteger(candidateLimit) || candidateLimit < maxArticles || candidateLimit > MAX_FULL_TEXT_CANDIDATES) throw new Error("Invalid coverage candidate limit.");
  const results = await Promise.all(coverage.queries.map((query) => search({ query, windowDays, maxArticles: candidateLimit })));
  const unique = new Map(results.flatMap(({ articles }) => articles).map((article) => [article.id, article]));
  const candidates = [...unique.values()].slice(0, candidateLimit);
  const hydrated = new Array(candidates.length);
  const failures = [];
  let cursor = 0;
  let readableCount = 0;
  let timedOut = false;
  await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, async () => {
    while (cursor < candidates.length) {
      if (readableCount >= maxArticles) return;
      if (body.deadlineAt && Date.now() >= body.deadlineAt) { timedOut = true; return; }
      const index = cursor++, article = candidates[index];
      try {
        const result = article.content_status === "ok" && (article.text || article.content_md)
          ? { article } : await hydrate({ article });
        const next = result.article ?? result;
        if (next.content_status !== "ok" || !String(next.embeddingText ?? "").trim()) throw new Error("Full text unavailable");
        const readable = { ...next, embeddingText: `${next.title}. ${String(next.text || next.content_md).slice(0, 6000)}` };
        if (readableCount >= maxArticles) return;
        hydrated[index] = readable;
        readableCount += 1;
        onArticle?.(readable, { readableCount, searchedCandidates: candidates.length });
      } catch { failures.push({ articleId: article.id, reason: "Full text unavailable" }); }
    }
  }));
  const articles = hydrated.filter(Boolean).slice(0, maxArticles);
  if (timedOut) throw new Error(`Full-text search reached its three-minute limit after finding ${articles.length} readable articles. The readable articles found so far are still available.`);
  if (articles.length < 2) throw new Error("Fewer than two readable articles found. Try a broader news query.");
  return { query: coverage.queries[0], coverage: { queries: [...coverage.queries], windowDays, maxArticles }, window: results[0]?.window, articles, failures, searchedCandidates: candidates.length };
}

/** Project once, partition scopes, run registered finders per frame, then compose. */
async function compileMultiFrameMap(body, compilerOptions = {}) {
  const plan = body.plan;
  // All frames use this space. Embedding projection and collision grouping happen once.
  const base = await compileArticleMapPlan({ ...body, plan: {
    schemaVersion: 3, kind: "map_plan", title: plan.title, summary: plan.summary, coverage: plan.coverage,
    frame: { ...plan.space, scope: { kind: "current_frame" } }, routes: [],
  } }, compilerOptions);
  const resolvedPlan = {
    ...plan,
    space: { ...plan.space, resolution: base.frame.resolution.kind === "visual_collision"
      ? { kind: "fixed", zoom: base.frame.resolution.zoom }
      : plan.space.resolution },
  };
  const universe = new Set(base.frame.scope.articleIds);
  const corpus = new Set(body.articles.map(({ id }) => id));
  const scopes = resolvedPlan.frames.map((frame) => {
    if (frame.scope.kind === "article_ids") {
      for (const id of frame.scope.articleIds) if (!corpus.has(id)) throw new Error(`Frame ${frame.key} references unknown article ${id}.`);
      return new Set(frame.scope.articleIds.filter((id) => universe.has(id)));
    }
    if (frame.scope.kind === "current_frame") return new Set(universe);
    return new Set(base.frame.projections.filter(({ semanticY }) => frame.scope.kind === "semantic_positive" ? semanticY >= 0 : semanticY < 0).map(({ articleId }) => articleId));
  });
  const entries = partitionFrameSpace(base, resolvedPlan.frames, scopes);
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    entry.document.provenance.mapPlan = {
      schemaVersion: 3, kind: "map_plan", title: entry.title, summary: plan.summary, coverage: plan.coverage,
      frame: { ...resolvedPlan.space, scope: { kind: "article_ids", articleIds: entry.document.frame.scope.articleIds } }, routes: resolvedPlan.frames[index].routes,
    };
    entry.document = await generateFrameRoutes({ document: entry.document, articles: body.articles, routes: resolvedPlan.frames[index].routes });
    entry.document.provenance.frameKey = entry.key;
  }
  const shared = structuredClone(base);
  shared.frame.stations = sharedFrameStations(base, scopes);
  base.map = { sharedFrame: shared };
  const combined = composeFrameDocuments(base, entries, resolvedPlan);
  // Composition may exclude a large amount of context; fit the presentation only.
  if (!body.context?.preserveCamera) {
    const positions = combined.frame.stations.map(({ position }) => position);
    const xs = positions.map(({ x }) => x), ys = positions.map(({ y }) => y);
    const viewport = combined.presentation.camera.viewport;
    combined.presentation.camera = { viewport,
      center: { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 },
      zoom: Math.max(0.1, Math.min(12, viewport.width / (Math.max(...xs) - Math.min(...xs) + 80), viewport.height / (Math.max(...ys) - Math.min(...ys) + 80))) };
  }
  return reidentifyMapDocument(combined, resolvedPlan);
}

/** Semantics is recomputed only when its settings change; scopes retain their article IDs. */
export async function editMapContext(body, { compile = compileArticleMapPlan } = {}) {
  const document = validateFrameDocument(body?.document);
  const previous = normalizeMapPlan(document.provenance.mapPlan);
  const plan = contextEditPlan(document, body);
  const changed = JSON.stringify(plan.space.axes.y) !== JSON.stringify(previous.space.axes.y);
  const shared = document.map.sharedFrame ?? document;
  const required = new Set(shared.frame.scope.articleIds);
  const articles = (body.articles ?? []).filter(article => required.has(article.id));
  if (articles.length !== required.size || new Set(articles.map(a => a.id)).size !== required.size) throw new Error('Supply every stored context article exactly once.');
  return compile({ plan, articles, context: { scopeArticleIds: [...required], camera: document.presentation.camera } },
    { frozenSemantics: changed ? null : shared.frame.projections });
}
