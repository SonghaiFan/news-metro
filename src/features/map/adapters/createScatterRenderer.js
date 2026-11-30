import paper from "paper";
import {
  clusterByDisplayCollision,
  connectorsAtZoom,
  findDisplayConnectors,
} from "@/lib/map/displayClusters";
import { displayStation, MINOR_RADIUS } from "@/lib/map/displayResolution";
import { layoutGridForResolution, snapMapPoint } from "@/lib/map/layoutGrid";
import { clearMetroMapHover, syncMetroCanvasGrid } from "@/lib/map/metroflowView";
import { createScatterConnectorLayer } from "@/features/map/adapters/createScatterConnectorLayer";
import { createScatterLabelLayout } from "@/features/map/adapters/createScatterLabelLayout";
import { drawScatterStations } from "@/features/map/adapters/drawScatterStations";

function splitStationMembers(members, contextScopeMemberships, selectedScope) {
  if (contextScopeMemberships.length) {
    const groupedMembers = members.reduce((groups, member) => {
      const signature = contextScopeMemberships
        .map((articleIds) => articleIds.includes(member.article.id) ? "1" : "0")
        .join("");
      groups.set(signature, [...(groups.get(signature) ?? []), member]);
      return groups;
    }, new Map());
    return [...groupedMembers.values()].map(displayStation);
  }
  if (!selectedScope) return [displayStation(members)];
  return [
    members.filter(({ article }) => selectedScope.has(article.id)),
    members.filter(({ article }) => !selectedScope.has(article.id)),
  ].filter((group) => group.length).map(displayStation);
}

/** Draws and restyles scatter topology without owning camera or React state. */
export function createScatterRenderer({
  canvas,
  contextScopeMemberships,
  draftStationIdsRef,
  eligibleStationIds,
  externalHoverArticleRef,
  getFrameController,
  getHoverController,
  hoverStationRef,
  latestArticleByIdRef,
  layoutGrid,
  lockedStations,
  nodesRef,
  readOnlyPreview,
  resolutionController,
  selectedRef,
  selectedScopeRef,
  selectedStationRef,
  updateAxes,
  verticalTime,
}) {
  let resolution = { stations: [], connectors: [] };
  let stationVisuals = new Map();
  const geometryZoom = resolutionController.geometryZoom;
  const stationFillColor = (members = []) => selectedScopeRef.current
    && members.some(({ article }) => selectedScopeRef.current.has(article.id))
    ? "#fff7b5"
    : "#ffffff";
  const stationStrokeColor = (members = []) => selectedScopeRef.current
    && members.some(({ article }) => selectedScopeRef.current.has(article.id))
    ? "#0101fd"
    : "#30303a";
  const connectorLayer = createScatterConnectorLayer({
    getGeometryZoom: geometryZoom,
    getResolution: () => resolution,
    stationFillColor,
    stationStrokeColor,
  });
  const styleStation = (stationId) => {
    const visual = stationVisuals.get(stationId);
    if (!visual) return;
    const isSelected = visual.selectedByArticle
      || selectedStationRef.current === stationId
      || draftStationIdsRef.current.has(stationId);
    visual.circle.fillColor = stationFillColor(visual.members);
    visual.circle.strokeColor = stationStrokeColor(visual.members);
    visual.circle.strokeWidth = (isSelected ? 3.4 : 2) / geometryZoom();
    if (visual.count) visual.count.fillColor = "#30303a";
  };
  const labelLayout = createScatterLabelLayout({
    externalHoverArticleRef,
    getGeometryZoom: geometryZoom,
    getStationVisuals: () => stationVisuals,
    hoverStationRef,
    isStationSelected: (stationId) => selectedStationRef.current === stationId
      || draftStationIdsRef.current.has(stationId),
    readOnlyPreview,
  });
  const enforceLayerOrder = () => {
    connectorLayer.bringBordersToFront();
    stationVisuals.forEach((visual) => visual.circle?.bringToFront());
    connectorLayer.bringCoversToFront();
    stationVisuals.forEach((visual) => {
      visual.count?.bringToFront();
      visual.label?.bringToFront();
    });
  };
  const restyleForCameraZoom = () => {
    const zoom = geometryZoom();
    const radius = MINOR_RADIUS / zoom;
    stationVisuals.forEach((visual, stationId) => {
      const currentRadius = visual.circle.bounds.width / 2;
      if (currentRadius > 0) visual.circle.scale(radius / currentRadius, visual.circle.position);
      styleStation(stationId);
      if (visual.count) {
        visual.count.fontSize = 9 / zoom;
        visual.count.point = visual.center.add([0, 3 / zoom]);
      }
      if (visual.label) {
        visual.label.fontSize = 11 / zoom;
        visual.label.point = visual.center.add([0, -(MINOR_RADIUS + 7) / zoom]);
        const labelLeft = paper.view.projectToView(visual.label.bounds.topLeft).x;
        const labelRight = paper.view.projectToView(visual.label.bounds.bottomRight).x;
        const edgeShift = labelLeft < 6 ? 6 - labelLeft
          : labelRight > paper.view.viewSize.width - 6
            ? paper.view.viewSize.width - 6 - labelRight : 0;
        if (edgeShift) visual.label.position.x += edgeShift / paper.view.zoom;
      }
    });
    connectorLayer.rebuild();
    enforceLayerOrder();
  };
  const buildStations = () => {
    const grid = layoutGrid ?? layoutGridForResolution(resolutionController.currentZoom());
    const stations = Array.isArray(lockedStations)
    ? lockedStations.map((station) => ({
      ...station,
      center: new paper.Point(station.center.x, station.center.y),
    }))
    : clusterByDisplayCollision(
      nodesRef.current,
      (point) => point.multiply(resolutionController.currentZoom()),
      MINOR_RADIUS,
    ).flatMap((members) => splitStationMembers(
      members,
      contextScopeMemberships,
      selectedScopeRef.current,
    ));
    return stations.map((station) => ({
      ...station,
      center: new paper.Point(snapMapPoint(station.center, grid)),
    }));
  };
  const draw = ({ labels = true } = {}) => {
    clearMetroMapHover();
    paper.project.activeLayer.removeChildren();
    stationVisuals = new Map();
    connectorLayer.clear();
    new paper.Path.Rectangle({
      from: verticalTime ? [60, 70] : [70, 70],
      to: verticalTime ? [830, 1710] : [1710, 840],
      fillColor: new paper.Color(1, 1, 1, 0.001),
    });
    const stations = buildStations();
    const connectors = Array.isArray(lockedStations)
      ? connectorsAtZoom(stations, resolutionController.currentZoom(), MINOR_RADIUS)
      : findDisplayConnectors(
        stations,
        (point) => point.multiply(resolutionController.currentZoom()),
        MINOR_RADIUS,
      );
    resolution = { stations, connectors };
    resolutionController.rememberRenderedZoom();
    getFrameController().refresh();
    stationVisuals = drawScatterStations({
      draftStationIdsRef,
      eligibleStationIds,
      geometryZoom,
      labels,
      latestArticleByIdRef,
      resolutionZoom: resolutionController.currentZoom(),
      selectedRef,
      selectedStationRef,
      stationFillColor,
      stationStrokeColor,
      stations,
    });
    connectorLayer.rebuild();
    labelLayout.layout();
    getHoverController().apply();
    updateAxes();
    paper.view.update();
    syncMetroCanvasGrid(
      canvas,
      layoutGrid ?? layoutGridForResolution(resolutionController.currentZoom()),
    );
  };
  const setPerformanceLabelsVisible = (isVisible) => {
    paper.project.activeLayer.children.forEach((item) => {
      if (item.data?.performanceLabel) item.visible = isVisible;
    });
    paper.view.update();
  };

  return {
    draw,
    enforceLayerOrder,
    getResolution: () => resolution,
    getStationVisuals: () => stationVisuals,
    labelLayout,
    restyleForCameraZoom,
    setPerformanceLabelsVisible,
    styleStation,
  };
}
