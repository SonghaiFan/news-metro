import {
  clearMetroMapHover,
  highlightPaperItems,
  recedePaperItem,
} from "./metroHoverEffects.js";

function focusItemsForMap(map, focus) {
  const primaryStation = focus.articleId
    ? map.stations().find((station) => station.articleId === focus.articleId
      || station.articleIds?.includes(focus.articleId))
    : null;
  const nodeId = focus.nodeId ?? primaryStation?.parentMajorId ?? primaryStation?.nodeId ?? null;
  const nodeIds = new Set(focus.articleId
    ? [nodeId].filter(Boolean)
    : (focus.nodeIds ?? [nodeId]).filter(Boolean));
  const nodeStations = [...nodeIds].flatMap((id) => map.findStationsByNodeId(id));
  const focusedTrack = focus.trackId && !focus.nodeId && !focus.articleId && !focus.segmentId
    ? map.findTrack(focus.trackId)
    : null;
  const focusedSegmentResult = focus.segmentId ? map.findSegment(focus.segmentId) : null;
  const hoveredPathTrack = focusedTrack?.role === "found-path"
    ? focusedTrack
    : focusedSegmentResult?.track?.role === "found-path" ? focusedSegmentResult.track : null;

  const contextTrack = map.tracks.find((track) => track.role === "display-context");
  if (contextTrack && hoveredPathTrack) {
    const pathStationIds = new Set(contextTrack.stations
      .filter((station) => station.labelVisible)
      .map((station) => station.id));
    contextTrack.stations.forEach((station) => {
      if (pathStationIds.has(station.id)) return;
      [station.path, station.badgeElement, station.textElement].forEach(recedePaperItem);
    });
    map.connections
      .filter((connection) => connection.role !== "found-path-connector")
      .forEach((connection) => connection.allPaths().forEach(recedePaperItem));
    map.tracks
      .filter((track) => track.role !== "display-context" && track !== hoveredPathTrack)
      .flatMap((track) => track.segments)
      .forEach((segment) => [segment.path, segment.labelElement].forEach(recedePaperItem));
  }

  const pulseItems = [];
  if (focus.articleId && primaryStation) {
    pulseItems.push(primaryStation.path);
  } else if (nodeIds.size) {
    pulseItems.push(...nodeStations.map((station) => station.path));
    map.connections
      .filter((connection) => nodeIds.has(connection.semanticNodeId))
      .forEach((connection) => {
        pulseItems.push(...connection.allPaths().filter((path) => path.strokeWidth > 0));
      });
  }
  if (focusedTrack) pulseItems.push(...focusedTrack.segments.map((segment) => segment.path));
  if (focus.segmentId && focusedSegmentResult?.segment) {
    const { segment } = focusedSegmentResult;
    pulseItems.push(segment.path, ...[segment.stationA, segment.stationB].map((station) => station.path));
  }
  return pulseItems;
}

export function highlightMetroMap(map, focus, options = {}) {
  if (!map || !focus || (!focus.nodeId && !focus.articleId && !focus.segmentId && !focus.trackId)) {
    clearMetroMapHover();
    return;
  }
  highlightPaperItems({
    focusItems: focusItemsForMap(map, focus),
    enforceVisualLayerOrder: () => map.enforceVisualLayerOrder?.(),
    bringForeground: options.bringForeground,
  });
}
