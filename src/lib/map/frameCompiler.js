import { frameEnvelope } from "@/domain/mapContext.js";
import { toMultiFramePlan } from "@/domain/mapPlans.js";
import {
  collapsePathToCompoundVisits,
  createDisplayPathDefinition,
  createOrderedDisplayPath,
  createMultiTrackMetroModel,
  resolveDisplayPath,
  TRACK_COLORS,
} from "./displayPath.js";
import { ARTICLE_MAP_BOUNDS, STATION_RADIUS_PX } from "@/domain/frameCoordinates.js";
import { connectorsAtZoom } from "./displayClusters.js";
import { projectMapCamera, projectMapPoint, unprojectMapPoint } from "./mapProjection.js";

export async function requestFrameDocument(request, fetchImpl = fetch) {
  const query = request.articles?.[0]?.search_query || "current coverage";
  const plan = request.plan ?? toMultiFramePlan({
    schemaVersion: 3, kind: "map_plan", title: "Custom frame", summary: "A frame defined by the reader.",
    coverage: { queries: [query], windowDays: 30, maxArticles: 80 },
    frame: {
      scope: { kind: "article_ids", articleIds: request.context.scopeArticleIds },
      resolution: { kind: "fixed", zoom: request.context.resolutionZoom },
      axes: { x: { kind: "published_time", direction: "ascending" }, y: request.template?.id === "semantic-frame"
        ? { kind: "semantic_contrast", upper: request.parameters?.upperAnchor, lower: request.parameters?.lowerAnchor,
            upperArticleId: request.parameters?.upperArticleId, lowerArticleId: request.parameters?.lowerArticleId }
        : { kind: "semantic_position" } },
      grouping: { kind: "visual_collision", density: "balanced", preserveConnections: true },
    }, routes: [],
  });
  const payload = {
    ...request,
    context: { ...request.context, preserveCamera: !request.plan },
    plan: { ...plan, coverage: plan.coverage.queries[0] === "current coverage" ? { ...plan.coverage, queries: [query] } : plan.coverage },
    articles: Array.isArray(request?.articles)
      ? request.articles.map((article) => ({
        id: article?.id,
        timestamp: article?.timestamp,
        title: article?.title,
        embeddingText: article?.embeddingText,
        semanticY: article?.semanticY,
      }))
      : request?.articles,
  };
  const response = await fetchImpl("/api/map-plans/compile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? `Frame compilation failed with status ${response.status}.`);
  return result;
}

export function frameDocumentStations(document, articles, { verticalTime = false } = {}) {
  const frame = document?.frame;
  if (!frame?.id || !Array.isArray(frame.stations)) {
    throw new Error("Frame compiler returned an invalid FrameDocument.");
  }
  const articleById = new Map(articles.map((article) => [article.id, article]));
  return frame.stations.map((station) => {
    const members = station.articleIds.map((articleId) => {
      const article = articleById.get(articleId);
      if (!article) throw new Error(`Compiled frame references unknown article ${articleId}.`);
      return { article };
    });
    const center = projectMapPoint(station.position, verticalTime);
    return {
      id: station.id,
      members,
      center,
      semanticY: station.semanticY,
      time: station.timeMs,
    };
  });
}

/** Commit the exact topology the reader approved in Frame.
 *
 * The server still supplies the validated FrameDocument, axes, provenance and
 * camera, but it must not independently recluster a manual Frame after the
 * preview has already resolved visual collisions. That second interpretation
 * can turn the 42 visible preview stations into 40 different Connect stations.
 */
export function commitPreviewTopology(
  document,
  previewStations,
  resolutionZoom,
  { verticalTime = false } = {},
) {
  if (!document?.frame || !Array.isArray(previewStations) || !previewStations.length) {
    return document;
  }
  const stations = previewStations.map((station) => {
    const articleIds = station.members
      .map(({ article }) => article.id)
      .filter(Boolean)
      .sort();
    const position = unprojectMapPoint(station.center, verticalTime);
    return {
      id: station.id,
      articleIds,
      position: { x: position.x, y: position.y },
      semanticY: station.semanticY,
      timeMs: station.time,
    };
  });
  const scopeArticleIds = [...new Set(stations.flatMap(({ articleIds }) => articleIds))].sort();
  const zoom = Number.isFinite(resolutionZoom)
    ? resolutionZoom
    : document.frame.resolution?.zoom ?? 1;
  if (document.map?.frames.length > 1) {
    throw new Error("Edit individual scopes with the scope selection operation; a single preview cannot replace multiple scopes.");
  }
  const scope = { kind: "article_ids", articleIds: scopeArticleIds };
  const resolution = {
    ...document.frame.resolution,
    zoom,
    bucket: Math.round(Math.log(Math.max(0.1, zoom)) / Math.log(1.12)),
  };
  const updateFrame = (frame) => ({
    ...frame,
    scope: { ...frame.scope, ...scope },
    resolution,
    projections: frame.projections.filter(({ articleId }) => scopeArticleIds.includes(articleId)),
    stations,
  });
  const next = structuredClone(document);
  next.frame = updateFrame(next.frame);
  next.frame.envelope = frameEnvelope(next.frame);
  const plan = next.provenance.mapPlan;
  if (next.map) {
    const entry = next.map.frames[0];
    if (next.map.sharedFrame) next.map.sharedFrame.frame = updateFrame(next.map.sharedFrame.frame);
    entry.document.frame = updateFrame(entry.document.frame);
    entry.document.provenance.mapPlan.frame = {
      ...entry.document.provenance.mapPlan.frame, scope, resolution: { kind: "fixed", zoom },
    };
    plan.space.resolution = { kind: "fixed", zoom };
    plan.frames[0].scope = scope;
    next.map.space = structuredClone(plan.space);
  } else if (plan) {
    plan.frame = { ...plan.frame, scope, resolution: { kind: "fixed", zoom } };
  }
  return next;
}

/** Preserve route intent when a frame is cropped.
 *
 * Route definitions refer to article groups rather than screen coordinates,
 * so resolving them against the new stations removes outside stops without
 * changing the order of the stops that remain. A one-stop result is no longer
 * a route and is intentionally omitted.
 */
export function cropRoutesToFrame(routes = [], stations = [], frame) {
  if (!frame) return [];
  return routes.flatMap((route) => {
    const resolved = resolveDisplayPath(stations, route.pathDefinition);
    if (resolved.stations.length < 2) return [];
    return [{
      ...route,
      stationCount: resolved.stations.length,
      frame: {
        ...route.frame,
        id: frame.id,
        label: frame.template?.name ?? frame.template?.id ?? "Frame",
        scopeArticleIds: frame.scope.articleIds,
        scopeStationCount: frame.stations.length,
        resolution: frame.resolution,
      },
    }];
  });
}

export function frameDocumentToPathModel(document, articles, options) {
  const frame = document?.frame;
  if (!frame?.id || !Array.isArray(frame.stations) || !Array.isArray(frame.tracks)) {
    throw new Error("Frame compiler returned an invalid FrameDocument.");
  }
  const stations = frameDocumentStations(document, articles, options);
  const stationById = new Map(stations.map((station) => [station.id, station]));
  const resolutionZoom = frame.resolution?.zoom ?? 1;
  const connectors = connectorsAtZoom(stations, resolutionZoom, STATION_RADIUS_PX);
  const camera = projectMapCamera(
    document.presentation?.camera,
    options?.verticalTime,
  );
  const runtimeTracks = frame.tracks.map((track, index) => {
    const pathStations = track.stationIds.map((stationId) => {
      const station = stationById.get(stationId);
      if (!station) throw new Error(`Compiled route references unknown station ${stationId}.`);
      return station;
    });
    return {
      id: track.id,
      color: TRACK_COLORS[index % TRACK_COLORS.length],
      pathResult: track.strategy?.kind === "article_order" ? createOrderedDisplayPath(stations, track.stationIds)
        : collapsePathToCompoundVisits(pathStations, connectors.filter(([a, b]) => track.stationIds.includes(a.id) && track.stationIds.includes(b.id)), pathStations),
    };
  });
  const model = createMultiTrackMetroModel(
    stations,
    connectors,
    runtimeTracks,
    {
      resolutionZoom,
      labelAvoidanceAxisY: options?.verticalTime
        ? null
        : ARTICLE_MAP_BOUNDS.top + (ARTICLE_MAP_BOUNDS.bottom - ARTICLE_MAP_BOUNDS.top) / 2,
    },
  );
  return {
    ...model,
    frameDocument: document,
    tracks: frame.tracks.map((track, index) => {
      const owner = document.map?.frames.find(({ key }) => key === track.sourceFrameKey)?.document.frame ?? frame;
      return {
        id: track.id,
      key: track.key,
      sourceFrameKey: track.sourceFrameKey,
      label: track.label,
      color: runtimeTracks[index].color,
      stationCount: runtimeTracks[index].pathResult.stations.length,
      pathDefinition: createDisplayPathDefinition(runtimeTracks[index].pathResult),
      frame: {
        id: owner.id,
        label: owner.template.name ?? owner.template.id,
        scopeArticleIds: owner.scope.articleIds,
        scopeStationCount: owner.stations.length,
        resolution: frame.resolution,
        semantic: {
          key: `${frame.template.id}@${frame.template.version}`,
          kind: frame.axes.y.kind,
          upper: frame.axes.y.upper ?? null,
          lower: frame.axes.y.lower ?? null,
        },
      },
      };
    }),
    view: {
      center: camera?.center ?? null,
      zoom: camera?.zoom ?? resolutionZoom,
      ...(camera?.viewport ? { viewport: camera.viewport } : {}),
    },
    revealTrackIds: frame.tracks.map(({ id }) => id),
  };
}

export async function requestFrameRoutes(document, articles, routes, fetchImpl = fetch, options = {}) {
  const response = await fetchImpl("/api/frames/routes", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...options, document, routes, articles: articles.map(({ id, title, embeddingText }) => ({ id, title, embeddingText })) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Route generation failed.");
  return result;
}

/** Route visibility is presentation state; deletion updates the saved headless graph too. */
export function retainDocumentRoutes(document, runtimeRoutes) {
  if (!document) return document;
  const kept = new Set(runtimeRoutes.map(({ id }) => id));
  const next = structuredClone(document);
  next.frame.tracks = next.frame.tracks.filter(({ id }) => kept.has(id));
  if (next.map) {
    for (const entry of next.map.frames) {
      const keys = new Set(next.frame.tracks.filter((track) => track.sourceFrameKey === entry.key).map((track) => track.key.split("/").slice(1).join("/")));
      entry.document.frame.tracks = entry.document.frame.tracks.filter(({ key }) => keys.has(key));
      next.provenance.mapPlan.frames = next.provenance.mapPlan.frames.map((frame) => frame.key === entry.key ? { ...frame, routes: frame.routes.filter(({ key }) => keys.has(key)) } : frame);
      if (entry.document.provenance.mapPlan) entry.document.provenance.mapPlan.routes = entry.document.provenance.mapPlan.routes.filter(({ key }) => keys.has(key));
    }
  } else if (next.provenance.mapPlan) next.provenance.mapPlan.routes = next.provenance.mapPlan.routes.filter(({ key }) => next.frame.tracks.some((track) => track.key === key));
  return next;
}

export async function requestScopeEdit(document, frameKey, articleIds, fetchImpl = fetch, options = {}) {
  const response = await fetchImpl("/api/maps/scope", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...options, document, frameKey, articleIds }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Scope edit failed.");
  return result;
}

export async function requestContextEdit(document, articles, settings, fetchImpl = fetch) {
  const response = await fetchImpl("/api/maps/context", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ document, ...settings, articles: articles.map(({ id, timestamp, title, embeddingText, semanticY }) => ({ id, timestamp, title, embeddingText, semanticY })) }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Context update failed.");
  return result;
}
