import paper from "paper";
import { createArticleProjector } from "./articleGeometry.js";
import { clusterByDisplayCollision, connectorsAtZoom } from "./displayClusters.js";
import { STATION_RADIUS_PX } from "@/domain/frameCoordinates.js";
import { projectMapPoint } from "./mapProjection.js";

export const MINOR_RADIUS = STATION_RADIUS_PX;

export function articleNodes(articles, { verticalTime = false } = {}) {
  const project = createArticleProjector(articles);
  return articles.map((article) => {
    const position = project(article);
    const point = projectMapPoint(position, verticalTime);
    return {
      article,
      semanticY: position.semanticY,
      point: new paper.Point(point.x, point.y),
    };
  });
}

export function displayStation(members) {
  const center = members
    .reduce((sum, member) => sum.add(member.point), new paper.Point(0, 0))
    .divide(members.length);
  const times = members
    .map(({ article }) => Date.parse(article.timestamp))
    .filter(Number.isFinite);
  return {
    id: members.map(({ article }) => article.id).sort().join("::"),
    members,
    center,
    semanticY: members.reduce(
      (sum, member) => sum + member.semanticY,
      0,
    ) / members.length,
    time: times.reduce((sum, value) => sum + value, 0) / times.length,
  };
}

export function displayResolution(nodes, zoom) {
  const projectToView = (point) => point.multiply(zoom);
  const stations = clusterByDisplayCollision(
    nodes,
    projectToView,
    MINOR_RADIUS,
  ).map(displayStation);
  return {
    stations,
    connectors: connectorsAtZoom(stations, zoom, MINOR_RADIUS),
  };
}

export function resolutionSignature(stations, connectors, tracks, zoom) {
  const connectorIds = connectors.map(([first, second]) =>
    [first.id, second.id].sort().join("~")
  ).sort();
  return [
    stations.map(({ id }) => id).sort().join("|"),
    connectorIds.join("|"),
    tracks.map(({ id, pathResult }) =>
      `${id}:${pathResult.stations.map(({ id: stationId }) => stationId).join("|")}`
    ).join("||"),
    Math.round(Math.log(Math.max(0.1, zoom)) / Math.log(1.12)),
  ].join("||");
}

export function preservePathControls(model, currentMap) {
  const controls = new Map((currentMap?.segments?.() ?? [])
    .filter((segment) => segment.controlPoint)
    .map((segment) => [segment.id, segment.controlPoint]));
  const stationLabels = new Map((currentMap?.stations?.() ?? []).map((station) => [
    station.id,
    {
      labelVisible: station.labelVisible,
      textPositionRel: station.textPositionRel,
      textPositionManual: station.textPositionManual,
      textPositionAnchor: station.textPositionAnchor,
    },
  ]));
  model.map.tracks.forEach((track) => {
    track.segments.forEach((segment) => {
      const control = controls.get(segment.id);
      if (control) segment.controlPoint = { x: control.x, y: control.y };
    });
    track.stations.forEach((station) => {
      const label = stationLabels.get(station.id);
      if (!label) return;
      station.labelVisible = label.labelVisible;
      station.textPositionRel = label.textPositionRel
        ? { x: label.textPositionRel.x, y: label.textPositionRel.y }
        : null;
      station.textPositionManual = Boolean(label.textPositionManual);
      station.textPositionAnchor = label.textPositionAnchor
        ? structuredClone(label.textPositionAnchor)
        : null;
    });
  });
  return model;
}
