import paper from "paper";
import { createMap } from "@/metroflow/core/map";
import { createTrack } from "@/metroflow/core/track";
import { createSegment } from "@/metroflow/core/segment";
import { createStation, createStationMinor } from "@/metroflow/core/station";
import { createConnection } from "@/metroflow/core/connection";

export function saveMap(map) {
  const mapData = {
    semantic: map.semantic,
    layoutGrid: map.layoutGrid,
    tracks: map.tracks.map((track) => createTrackData(track)),
    connections: map.connections.map((connection) =>
      createConnectionData(connection)
    ),
  };

  return JSON.stringify(mapData);
}

function createTrackData(track) {
  const segmentStations = new Set(track.segments.flatMap((segment) => segment.stations));
  return {
    id: track.id,
    role: track.role,
    segmentStyle: track.segmentStyle,
    stationStyle: track.stationStyle,
    stations: track.stationsMajor
      .filter((station) => !segmentStations.has(station))
      .map((station) => createStationData(station)),
    segments: track.segments.map((segment) => createSegmentData(segment)),
  };
}

function createConnectionData(connection) {
  return {
    stationA: connection.stationA.id,
    stationB: connection.stationB.id,
    id: connection.id,
    role: connection.role,
    semanticNodeId: connection.semanticNodeId,
    fixedLength: connection.fixedLength,
    semanticLinkId: connection.semanticLinkId,
    edgeType: connection.edgeType,
    weight: connection.weight,
    similarity: connection.similarity,
    label: connection.label,
    distance: connection.distance,
    maxDistance: connection.maxDistance,
    sourceTrackId: connection.sourceTrackId,
    targetTrackId: connection.targetTrackId,
    relatedLinkIds: connection.relatedLinkIds,
  };
}

function createSegmentData(segment) {
  return {
    stationA: createStationData(segment.stationA),
    stationB: createStationData(segment.stationB),
    stationsUser: segment.stationsUser.map((station) =>
      createStationData(station)
    ),
    stationsAuto: segment.stationsAuto.map((station) =>
      createStationData(station)
    ),
    id: segment.id,
    role: segment.role,
    semanticLinkId: segment.semanticLinkId,
    edgeType: segment.edgeType,
    weight: segment.weight,
    label: segment.label,
    controlPoint: segment.controlPoint
      ? { x: segment.controlPoint.x, y: segment.controlPoint.y }
      : null,
  };
}

function createStationData(station) {
  return {
    position: { x: station.position.x, y: station.position.y },
    id: station.id,
    name: station.name,
    offsetFactor: station.offsetFactor,
    textPositionRel: station.textPositionRel
      ? { x: station.textPositionRel.x, y: station.textPositionRel.y }
      : null,
    textPositionManual: station.textPositionManual,
    textPositionAnchor: station.textPositionAnchor,
    kind: station.kind,
    nodeId: station.nodeId,
    articleId: station.articleId,
    articleIds: station.articleIds,
    readerArticleIds: station.readerArticleIds,
    representativeArticleId: station.representativeArticleId,
    compoundId: station.compoundId,
    parentMajorId: station.parentMajorId,
    timestamp: station.timestamp,
    annotationDate: station.annotationDate,
    annotationPublisher: station.annotationPublisher,
    annotationTitle: station.annotationTitle,
    annotationAdditionalArticleCount: station.annotationAdditionalArticleCount,
    timeRange: station.timeRange,
    semanticOffsetFactor: station.semanticOffsetFactor,
    semanticY: station.semanticY,
    labelAvoidanceAxisY: station.labelAvoidanceAxisY,
    lockedPositionY: station.lockedPositionY,
    timelineX: station.timelineX,
    timelineXRange: station.timelineXRange,
    labelVisible: station.labelVisible,
    labelMinimumDistance: station.labelMinimumDistance,
    coverImageUrl: station.coverImageUrl,
    instanceRole: station.instanceRole,
    articleRepresentation: station.articleRepresentation,
    badgeCount: station.badgeCount,
    interactive: station.interactive,
  };
}

function createStationMinorData(station) {
  return {
    position: { x: station.position.x, y: station.position.y },
    id: station.id,
    name: station.name,
    stationA: station.stationA.id,
    stationB: station.stationB.id,
  };
}

export function loadMap(mapJSON) {
  if (!mapJSON) {
    mapJSON = {
      tracks: [
        {
          id: "3794c750-6605-49df-b810-aa5b0ebb42e8",
          segmentStyle: {
            strokeColor: "red",
            strokeWidth: 8,
            selectionColor: "green",
            fullySelected: false,
          },
          stations: [
            { position: { x: 152, y: 239 }, id: "3fe7243d", name: "station" },
            { position: { x: 687, y: 495 }, id: "995a2376", name: "station" },
          ],
          stationsMinor: [],
        },
        {
          id: "6fe22ae9-cd61-4705-aa2d-c457e11901e9",
          segmentStyle: {
            strokeColor: "blue",
            strokeWidth: 8,
            selectionColor: "green",
            fullySelected: false,
          },
          stations: [
            { position: { x: 174, y: 142 }, id: "8cb86074", name: "station" },
            { position: { x: 764, y: 433 }, id: "882322b8", name: "station" },
          ],
          stationsMinor: [],
        },
      ],
    };
  } else if (typeof mapJSON === "string") {
    mapJSON = JSON.parse(mapJSON);
  }

  const map = createMap();
  map.semantic = mapJSON.semantic ?? null;
  map.layoutGrid = mapJSON.layoutGrid?.origin
    && Number.isFinite(mapJSON.layoutGrid.step)
    ? {
      origin: { x: mapJSON.layoutGrid.origin.x, y: mapJSON.layoutGrid.origin.y },
      step: mapJSON.layoutGrid.step,
    }
    : null;
  mapJSON.tracks.forEach((trackData) => loadTrack(map, trackData));
  mapJSON.connections?.forEach((connectionData) =>
    loadConnections(map, connectionData)
  );

  return map;
}

function loadConnections(map, connectionData) {
  const stationA = map.findStation(connectionData.stationA);
  const stationB = map.findStation(connectionData.stationB);
  const connection = map.createConnection(stationA, stationB);

  if (connection) {
    connection.id = connectionData.id;
    connection.role = connectionData.role ?? connection.role;
    connection.semanticNodeId = connectionData.semanticNodeId ?? null;
    connection.fixedLength = Number.isFinite(connectionData.fixedLength)
      ? connectionData.fixedLength
      : connection.fixedLength;
    connection.semanticLinkId = connectionData.semanticLinkId ?? null;
    connection.edgeType = connectionData.edgeType ?? null;
    connection.weight = connectionData.weight ?? null;
    connection.similarity = connectionData.similarity ?? null;
    connection.label = connectionData.label ?? null;
    connection.distance = connectionData.distance ?? null;
    connection.maxDistance = connectionData.maxDistance ?? null;
    connection.sourceTrackId = connectionData.sourceTrackId ?? null;
    connection.targetTrackId = connectionData.targetTrackId ?? null;
    connection.relatedLinkIds = connectionData.relatedLinkIds ?? [];
  }
  return connection;
}

function loadTrack(map, trackData) {
  const track = map.createTrack();
  track.id = trackData.id;
  track.role = trackData.role ?? track.role;
  track.setSegmentStyle(trackData.segmentStyle);
  track.setStationStyle(trackData.stationStyle);

  (trackData.stations ?? []).forEach((stationData) => {
    const station = track.createStationFree(new paper.Point(
      stationData.position.x,
      stationData.position.y,
    ));
    station.id = stationData.id;
    station.name = stationData.name;
    loadStationPresentation(station, stationData);
  });

  trackData.segments.forEach((segmentData) =>
    loadSegment(map, track, segmentData)
  );
  const orderedStations = [];
  track.segments.forEach((segment) => {
    [segment.stationA, segment.stationB].forEach((station) => {
      if (!orderedStations.includes(station)) orderedStations.push(station);
    });
  });
  track.stations.forEach((station) => {
    if (!orderedStations.includes(station)) orderedStations.push(station);
  });
  track.stations = orderedStations;

  return track;
}

function loadSegment(map, track, segmentData) {
  const stationAPoint = new paper.Point(
    segmentData.stationA.position.x,
    segmentData.stationA.position.y
  );
  const stationBPoint = new paper.Point(
    segmentData.stationB.position.x,
    segmentData.stationB.position.y
  );
  const stationA = map.findStation(segmentData.stationA.id);
  const stationB = map.findStation(segmentData.stationB.id);

  let segment = null;

  if (stationA && stationB) {
    segment = track.createSegment(stationA, stationB);
  } else if (stationA) {
    const newStationB = track.createStationFree(stationBPoint, stationA);
    newStationB.id = segmentData.stationB.id;
    newStationB.name = segmentData.stationB.name;
    segment = track.findSegmentsForStation(newStationB)[0];
  } else if (stationB) {
    const newStationA = track.createStationFree(stationAPoint);
    newStationA.id = segmentData.stationA.id;
    newStationA.name = segmentData.stationA.name;
    segment = track.createSegment(newStationA, stationB);
  } else {
    const newStationA = track.createStationFree(stationAPoint);
    newStationA.id = segmentData.stationA.id;
    newStationA.name = segmentData.stationA.name;
    const newStationB = track.createStationFree(stationBPoint);
    newStationB.id = segmentData.stationB.id;
    newStationB.name = segmentData.stationB.name;
    segment = track.createSegment(newStationA, newStationB);
  }

  console.assert(segment);
  segment.role = segmentData.role ?? segment.role;
  segment.semanticLinkId = segmentData.semanticLinkId ?? null;
  segment.edgeType = segmentData.edgeType ?? null;
  segment.weight = segmentData.weight ?? null;
  segment.label = segmentData.label ?? null;
  segment.controlPoint = segmentData.controlPoint
    ? new paper.Point(segmentData.controlPoint.x, segmentData.controlPoint.y)
    : null;
  loadStationPresentation(segment.stationA, segmentData.stationA);
  loadStationPresentation(segment.stationB, segmentData.stationB);
  [segment.stationA, segment.stationB].forEach((station) => {
    if (!track.stations.includes(station)) track.stations.push(station);
  });

  // Draw the segment to ensure it has a path
  segment.draw();

  segmentData.stationsUser.forEach((stationData) => {
    if (
      segment.stationA.id === stationData.id ||
      segment.stationB.id === stationData.id
    ) {
      return;
    }
    const station = track.createStationOnSegment(
      segment,
      stationData.offsetFactor
    );
    station.offsetFactor = stationData.offsetFactor;
    station.id = stationData.id;
    station.name = stationData.name;
    loadStationPresentation(station, stationData);
  });

  segmentData.stationsAuto.forEach((stationData) => {
    const position = new paper.Point(
      stationData.position.x,
      stationData.position.y
    );
    const station = track.createStationMinor(position, segment);
    station.id = stationData.id;
    station.name = stationData.name;
    loadStationPresentation(station, stationData);
  });

  return segment;
}

function loadStationPresentation(station, stationData) {
  if (!station || !stationData) return;
  station.name = stationData.name ?? station.name;
  station.textPositionRel = stationData.textPositionRel
    ? new paper.Point(stationData.textPositionRel.x, stationData.textPositionRel.y)
    : null;
  station.textPositionManual = Boolean(stationData.textPositionManual);
  station.textPositionAnchor = stationData.textPositionAnchor ?? null;
  station.kind = stationData.kind ?? station.kind;
  station.nodeId = stationData.nodeId ?? null;
  station.articleId = stationData.articleId ?? null;
  station.articleIds = Array.isArray(stationData.articleIds)
    ? [...stationData.articleIds]
    : station.articleId
      ? [station.articleId]
      : [];
  station.readerArticleIds = Array.isArray(stationData.readerArticleIds)
    ? [...stationData.readerArticleIds]
    : [...station.articleIds];
  station.representativeArticleId = stationData.representativeArticleId ?? null;
  station.compoundId = stationData.compoundId ?? null;
  station.parentMajorId = stationData.parentMajorId ?? null;
  station.timestamp = stationData.timestamp ?? null;
  station.annotationDate = stationData.annotationDate ?? null;
  station.annotationPublisher = stationData.annotationPublisher ?? null;
  station.annotationTitle = stationData.annotationTitle ?? null;
  station.annotationAdditionalArticleCount = Number.isFinite(stationData.annotationAdditionalArticleCount)
    ? Math.max(0, stationData.annotationAdditionalArticleCount)
    : 0;
  station.timeRange = stationData.timeRange ?? null;
  station.semanticOffsetFactor = Number.isFinite(stationData.semanticOffsetFactor)
    ? stationData.semanticOffsetFactor
    : null;
  station.semanticY = Number.isFinite(stationData.semanticY)
    ? stationData.semanticY
    : null;
  station.labelAvoidanceAxisY = Number.isFinite(stationData.labelAvoidanceAxisY)
    ? stationData.labelAvoidanceAxisY
    : null;
  station.lockedPositionY = Number.isFinite(stationData.lockedPositionY)
    ? stationData.lockedPositionY
    : null;
  if (Number.isFinite(station.lockedPositionY)) {
    station.position.y = station.lockedPositionY;
  }
  station.timelineX = Number.isFinite(stationData.timelineX)
    ? stationData.timelineX
    : null;
  station.timelineXRange = Array.isArray(stationData.timelineXRange)
    && stationData.timelineXRange.length === 2
    && stationData.timelineXRange.every(Number.isFinite)
    ? [...stationData.timelineXRange]
    : null;
  station.labelVisible = stationData.labelVisible !== false;
  station.labelMinimumDistance = Number.isFinite(stationData.labelMinimumDistance)
    ? Math.max(0, stationData.labelMinimumDistance)
    : 0;
  station.coverImageUrl = typeof stationData.coverImageUrl === "string"
    ? stationData.coverImageUrl
    : null;
  station.instanceRole = stationData.instanceRole ?? station.instanceRole;
  station.articleRepresentation = stationData.articleRepresentation ?? null;
  station.badgeCount = Number.isFinite(stationData.badgeCount)
    ? stationData.badgeCount
    : null;
  station.interactive = stationData.interactive !== false;
}
