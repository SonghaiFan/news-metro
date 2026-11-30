import {
  createMultiTrackMetroModel,
  resolveDisplayPath,
} from "@/lib/map/displayPath";
import { connectorsAtZoom } from "@/lib/map/displayClusters";
import { displayResolution, MINOR_RADIUS } from "@/lib/map/displayResolution";
import { retainDocumentRoutes } from "@/lib/map/frameCompiler";
import { projectMapPoint } from "@/lib/map/mapProjection";

/** Rebuilds the Metro renderer model while retaining the committed frame. */
export function buildRouteMapModel({
  articleById,
  articleSetKey,
  current,
  nodes,
  revealRouteIds = [],
  routes,
  verticalTime,
  view = current?.view ?? null,
}) {
  const frozenFrame = current?.frameDocument?.frame;
  const resolutionZoom = frozenFrame?.resolution.zoom
    ?? view?.resolutionZoom
    ?? view?.zoom
    ?? 1;
  const frozenStations = frozenFrame?.stations.map((station) => ({
    id: station.id,
    members: station.articleIds
      .map((articleId) => ({ article: articleById.get(articleId) }))
      .filter(({ article }) => article),
    center: projectMapPoint(station.position, verticalTime),
    semanticY: station.semanticY,
    time: station.timeMs,
  }));
  const { stations, connectors } = frozenStations
    ? {
      stations: frozenStations,
      connectors: connectorsAtZoom(frozenStations, resolutionZoom, MINOR_RADIUS),
    }
    : displayResolution(nodes, resolutionZoom);
  const visibleRoutes = routes.filter((route) => !route.hidden);
  const resolvedRoutes = visibleRoutes.map((route) => ({
    id: route.id,
    color: route.color,
    pathResult: resolveDisplayPath(stations, route.pathDefinition),
  }));
  const model = createMultiTrackMetroModel(stations, connectors, resolvedRoutes, {
    resolutionZoom,
  });
  return {
    ...model,
    articleSetKey,
    tracks: routes,
    view,
    revealTrackIds: revealRouteIds.filter((id) =>
      visibleRoutes.some((route) => route.id === id)
    ),
    frameDocument: retainDocumentRoutes(current?.frameDocument, routes),
    frameEditor: current?.frameEditor ?? null,
  };
}
