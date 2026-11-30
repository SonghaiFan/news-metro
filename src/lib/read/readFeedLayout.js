import { assignEditorialRoles, createEditorialLayout } from "./editorialLayout.js";
import { clusterByDisplayCollision } from "@/lib/map/displayClusters.js";
import { createArticleProjector } from "@/lib/map/articleGeometry.js";
import { STATION_RADIUS_PX } from "@/domain/frameCoordinates.js";

const DAY_MS = 86_400_000;
const EDITORIAL_RESOLUTION_ZOOM = 0.5;

function previewStations(articles) {
  const project = createArticleProjector(articles);
  const nodes = articles.map((article) => ({ article, point: project(article) }));
  return clusterByDisplayCollision(
    nodes,
    ({ x, y }) => ({ x: x * EDITORIAL_RESOLUTION_ZOOM, y: y * EDITORIAL_RESOLUTION_ZOOM }),
    STATION_RADIUS_PX,
  ).map((members) => ({
    id: members.map(({ article }) => article.id).sort().join("::"),
    articleIds: members.map(({ article }) => article.id),
  }));
}

function recentCutoff(articles, range) {
  const times = articles.map(({ timestamp }) => Date.parse(timestamp)).filter(Number.isFinite);
  if (!times.length) return Number.NEGATIVE_INFINITY;
  const first = Date.parse(range?.from);
  const last = Date.parse(range?.to);
  const start = Number.isFinite(first) ? first : Math.min(...times);
  const end = Math.max(Number.isFinite(last) ? last + DAY_MS : 0, ...times);
  const recentSpan = Math.min(7 * DAY_MS, Math.max(DAY_MS, (end - start) / 4));
  return end - recentSpan;
}

function stationPrimary(station, articleById, pointById) {
  const members = station.articleIds
    .map((id) => articleById.get(id))
    .filter(Boolean);
  const candidates = members.filter((article) =>
    !["unavailable", "irrelevant"].includes(article.content_status));
  if (!candidates.length) return null;
  const center = members.reduce((sum, article) => {
    const point = pointById.get(article.id);
    return { x: sum.x + point.x, y: sum.y + point.y };
  }, { x: 0, y: 0 });
  center.x /= members.length;
  center.y /= members.length;
  return candidates.sort((first, second) => {
    const firstPoint = pointById.get(first.id);
    const secondPoint = pointById.get(second.id);
    const firstDistance = Math.hypot(firstPoint.x - center.x, firstPoint.y - center.y);
    const secondDistance = Math.hypot(secondPoint.x - center.x, secondPoint.y - center.y);
    return firstDistance - secondDistance
      || Date.parse(second.timestamp) - Date.parse(first.timestamp)
      || String(first.id).localeCompare(String(second.id));
  })[0];
}

export function selectPrimaryCoverage(articles, mapRelations, range = null) {
  if (!articles.length) return null;
  const articleById = new Map(articles.map((article) => [article.id, article]));
  const project = createArticleProjector(articles);
  const pointById = new Map(articles.map((article) => [article.id, project(article)]));
  const stations = mapRelations?.stations?.length
    ? mapRelations.stations
    : previewStations(articles);
  const candidates = stations.map((station) => {
    const article = stationPrimary(station, articleById, pointById);
    const times = station.articleIds
      .map((id) => Date.parse(articleById.get(id)?.timestamp))
      .filter(Number.isFinite);
    return article && times.length ? {
      stationId: station.id,
      articleId: article.id,
      articleIds: station.articleIds.filter((id) => articleById.has(id)),
      time: times.reduce((sum, value) => sum + value, 0) / times.length,
    } : null;
  }).filter(Boolean);
  if (!candidates.length) return null;
  const cutoff = recentCutoff(articles, range);
  const recent = candidates.filter(({ time }) => time >= cutoff);
  const timely = recent.length ? recent : candidates;
  const meaningful = timely.some(({ articleIds }) => articleIds.length > 1)
    ? timely.filter(({ articleIds }) => articleIds.length > 1)
    : timely;
  return meaningful.sort((first, second) => second.time - first.time
    || second.articleIds.length - first.articleIds.length
    || String(first.stationId).localeCompare(String(second.stationId)))[0];
}

function putPrimaryCoverageFirst(entries, primary, relationAware = false) {
  if (!primary) return entries;
  const primaryEntry = entries.find(({ article }) => article.id === primary.articleId);
  const relationGroup = relationAware ? primaryEntry?.relationGroup : null;
  const stationIds = new Set(primary.articleIds);
  const focused = entries.filter((entry) => relationGroup
    ? entry.relationGroup === relationGroup
    : stationIds.has(entry.article.id));
  if (!focused.length) return entries;
  const focusedIds = new Set(focused.map(({ article }) => article.id));
  focused.sort((first, second) => Number(second.article.id === primary.articleId)
    - Number(first.article.id === primary.articleId)
    || Number(stationIds.has(second.article.id)) - Number(stationIds.has(first.article.id)));
  return [...focused, ...entries.filter(({ article }) => !focusedIds.has(article.id))];
}

function addNeighbor(adjacency, firstId, secondId) {
  if (!firstId || !secondId || firstId === secondId) return;
  if (!adjacency.has(firstId)) adjacency.set(firstId, new Set());
  adjacency.get(firstId).add(secondId);
}

function connectedComponents(stations, adjacency) {
  const componentByStation = new Map();
  stations.forEach((station) => {
    if (componentByStation.has(station.id)) return;
    const componentId = station.id;
    const pending = [station.id];
    for (let index = 0; index < pending.length; index += 1) {
      const stationId = pending[index];
      if (componentByStation.has(stationId)) continue;
      componentByStation.set(stationId, componentId);
      adjacency.get(stationId)?.forEach((neighborId) => pending.push(neighborId));
    }
  });
  return componentByStation;
}

function nearestTrackByStation(stations, adjacency) {
  const nearest = new Map();
  const pending = [];
  stations.forEach((station) => {
    const track = [...(station.tracks ?? [])]
      .sort((first, second) => String(first.id).localeCompare(String(second.id)))[0];
    if (!track) return;
    nearest.set(station.id, { distance: 0, track });
    pending.push(station.id);
  });

  for (let index = 0; index < pending.length; index += 1) {
    const stationId = pending[index];
    const current = nearest.get(stationId);
    adjacency.get(stationId)?.forEach((neighborId) => {
      const candidate = { distance: current.distance + 1, track: current.track };
      const previous = nearest.get(neighborId);
      const improves = !previous
        || candidate.distance < previous.distance
        || (candidate.distance === previous.distance
          && String(candidate.track.id).localeCompare(String(previous.track.id)) < 0);
      if (!improves) return;
      nearest.set(neighborId, candidate);
      pending.push(neighborId);
    });
  }
  return nearest;
}

export function createMapAwareFeedLayout(
  articles,
  mapRelations,
  { range = null, primaryCoverage = true } = {},
) {
  const editorial = createEditorialLayout(articles);
  const primary = primaryCoverage ? selectPrimaryCoverage(articles, mapRelations, range) : null;
  if (!mapRelations?.stations?.length) {
    return assignEditorialRoles(putPrimaryCoverageFirst(editorial, primary).map((entry) => ({
      article: entry.article,
      sourceIndex: entry.sourceIndex,
    })));
  }

  const baseRank = new Map(editorial.map((entry, index) => [entry.article.id, index]));
  const adjacency = new Map();
  mapRelations.edges.forEach((edge) => {
    addNeighbor(adjacency, edge.stationA, edge.stationB);
    addNeighbor(adjacency, edge.stationB, edge.stationA);
  });
  const componentByStation = connectedComponents(mapRelations.stations, adjacency);
  const nearestTrack = nearestTrackByStation(mapRelations.stations, adjacency);
  const trackedComponents = new Set(mapRelations.stations
    .filter((station) => station.tracks?.length)
    .map((station) => componentByStation.get(station.id)));
  const stationRank = new Map(mapRelations.stations.map((station) => [
    station.id,
    Math.min(...station.articleIds.map((articleId) => baseRank.get(articleId) ?? Number.MAX_SAFE_INTEGER)),
  ]));

  const decorated = editorial.map((entry) => {
    const relation = mapRelations.articles?.[entry.article.id];
    const stationId = relation?.stationId ?? null;
    const nearest = stationId ? nearestTrack.get(stationId) : null;
    const componentId = stationId ? componentByStation.get(stationId) : null;
    const componentHasTrack = trackedComponents.has(componentId);
    const isConnected = Boolean(relation?.connected);
    const relationGroup = componentHasTrack && componentId
      ? `tracked:${componentId}`
      : isConnected && componentId
        ? `connected:${componentId}`
        : null;
    return {
      ...entry,
      relationGroup,
      relationColor: nearest?.track.color ?? relation?.tracks?.[0]?.color ?? null,
      groupPriority: componentHasTrack ? 0 : isConnected ? 1 : 2,
      relationPriority: relation?.tracked ? 0 : isConnected ? 1 : 2,
      stationRank: stationRank.get(stationId) ?? baseRank.get(entry.article.id),
      baseRank: baseRank.get(entry.article.id),
    };
  });

  const groupRank = new Map();
  decorated.forEach((entry) => {
    if (!entry.relationGroup) return;
    const current = groupRank.get(entry.relationGroup) ?? {
      tracked: Number.MAX_SAFE_INTEGER,
      fallback: Number.MAX_SAFE_INTEGER,
    };
    current.fallback = Math.min(current.fallback, entry.baseRank);
    if (entry.relationPriority === 0) {
      current.tracked = Math.min(current.tracked, entry.baseRank);
    }
    groupRank.set(entry.relationGroup, current);
  });
  const rankOf = (entry) => {
    const group = groupRank.get(entry.relationGroup);
    if (!group) return entry.baseRank;
    return group.tracked === Number.MAX_SAFE_INTEGER ? group.fallback : group.tracked;
  };

  decorated.sort((first, second) => first.groupPriority - second.groupPriority
    || rankOf(first) - rankOf(second)
    || String(first.relationGroup ?? first.article.id)
      .localeCompare(String(second.relationGroup ?? second.article.id))
    || first.relationPriority - second.relationPriority
    || first.stationRank - second.stationRank
    || first.baseRank - second.baseRank);

  return assignEditorialRoles(putPrimaryCoverageFirst(decorated, primary, true).map((entry) => ({
    article: entry.article,
    sourceIndex: entry.sourceIndex,
    relationGroup: entry.relationGroup,
    relationColor: entry.relationColor,
  })));
}
