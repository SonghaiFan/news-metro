import paper from "paper";

export function findMetroMapHit(map, point, tolerance = 8) {
  const options = { segments: true, stroke: true, fill: true, tolerance };
  const hits = typeof paper.project.hitTestAll === "function"
    ? paper.project.hitTestAll(point, options)
    : [paper.project.hitTest(point, options)].filter(Boolean);

  const stationCandidates = [];
  let segmentHit = null;
  let connectionHit = null;
  let connection = null;
  for (const hit of hits) {
    const stationResult = map.findStationByPathId(hit.item.id);
    if (stationResult.station?.interactive !== false && stationResult.station) {
      stationCandidates.push({
        hit,
        station: stationResult.station,
        distance: stationResult.station.position.getDistance(point),
      });
    }
    if (!segmentHit && map.findSegmentByPathId(hit.item.id).segment) {
      segmentHit = hit;
    }
    if (!connectionHit) {
      const candidate = map.findConnectionByPathId(hit.item.id);
      if (candidate) {
        connectionHit = hit;
        connection = candidate;
      }
    }
  }
  stationCandidates.sort((first, second) => first.distance - second.distance);
  const station = stationCandidates[0]?.station ?? null;
  const stationHit = stationCandidates[0]?.hit ?? null;
  return {
    hit: stationHit ?? connectionHit ?? segmentHit ?? hits[0] ?? null,
    station,
    stationHit,
    segmentHit,
    connection,
    connectionHit,
  };
}
