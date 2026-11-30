const travelGraphCache = new WeakMap();

function addTravelEdge(adjacency, stationA, stationB, edge) {
  if (!stationA?.id || !stationB?.id || stationA.id === stationB.id) return;
  if (!adjacency.has(stationA.id)) adjacency.set(stationA.id, []);
  adjacency.get(stationA.id).push({ ...edge, from: stationA, to: stationB });
}

function buildTravelGraph(map) {
  const adjacency = new Map();
  map.stations().forEach((station) => adjacency.set(station.id, []));

  (map.tracks ?? [])
    .filter((track) => !["display-context", "frame-context"].includes(track.role))
    .forEach((track) => (track.segments ?? []).forEach((segment) => {
    if (!segment.path?.length) return;
    const stops = [...new Map(
      segment.stations.map((station) => [station.id, station]),
    ).values()]
      .map((station) => ({
        station,
        offset: station.id === segment.stationA.id
          ? 0
          : station.id === segment.stationB.id
            ? segment.path.length
            : segment.getOffsetOf(station.position),
      }))
      .sort((first, second) => first.offset - second.offset);

    for (let index = 0; index < stops.length - 1; index += 1) {
      const first = stops[index];
      const second = stops[index + 1];
      const length = Math.max(0.01, second.offset - first.offset);
      addTravelEdge(adjacency, first.station, second.station, {
        kind: "segment",
        path: segment.path,
        startOffset: first.offset,
        endOffset: second.offset,
        length,
        trackIds: [track.id],
      });
      addTravelEdge(adjacency, second.station, first.station, {
        kind: "segment",
        path: segment.path,
        startOffset: second.offset,
        endOffset: first.offset,
        length,
        trackIds: [track.id],
      });
    }
  }));

  map.connections
    .filter((connection) => connection.role === "found-path-connector"
      || connection.relatedLinkIds?.length)
    .forEach((connection) => {
    const { stationA, stationB } = connection;
    if (!stationA?.position || !stationB?.position) return;
    const length = Math.max(0.01, stationA.position.getDistance(stationB.position));
    addTravelEdge(adjacency, stationA, stationB, {
      kind: "connector",
      startPoint: stationA.position,
      endPoint: stationB.position,
      length,
      trackIds: connection.relatedLinkIds ?? [],
    });
    addTravelEdge(adjacency, stationB, stationA, {
      kind: "connector",
      startPoint: stationB.position,
      endPoint: stationA.position,
      length,
      trackIds: connection.relatedLinkIds ?? [],
    });
  });

  return adjacency;
}

function travelGraph(map) {
  let graph = travelGraphCache.get(map);
  if (!graph) {
    graph = buildTravelGraph(map);
    travelGraphCache.set(map, graph);
  }
  return graph;
}

export function findMetroFocusStations(map, focus = {}) {
  if (!map) return [];
  const stations = map.stations().filter((station) => station.interactive !== false);
  const prioritizeRouteStations = (candidates) => {
    const adjacency = travelGraph(map);
    return [...candidates].sort((first, second) =>
      (adjacency.get(second.id)?.length ?? 0) - (adjacency.get(first.id)?.length ?? 0)
    );
  };
  if (focus.stationId) {
    const exactStations = stations.filter((station) => station.id === focus.stationId);
    if (exactStations.length) return prioritizeRouteStations(exactStations);
  }
  if (focus.articleId) {
    const articleStations = stations.filter((station) =>
      station.articleId === focus.articleId
      || station.articleIds?.includes(focus.articleId)
    );
    if (articleStations.length) return prioritizeRouteStations(articleStations);
  }
  return focus.nodeId ? prioritizeRouteStations(map.findStationsByNodeId(focus.nodeId)) : [];
}

export function invalidateMetroTravelGraph(map) {
  if (map) travelGraphCache.delete(map);
}

export function findMetroTravelRoute(map, origin, destinations = [], options = {}) {
  if (!map || !origin?.id || !destinations.length) return null;
  const destinationIds = new Set(
    destinations.map((station) => station?.id).filter(Boolean),
  );
  if (destinationIds.has(origin.id)) {
    return { origin, destination: origin, steps: [], totalLength: 0 };
  }

  const adjacency = travelGraph(map);
  const allowedTrackIds = new Set(options.trackIds ?? []);
  const edgesFrom = (stationId) => (adjacency.get(stationId) ?? []).filter((edge) => (
    !allowedTrackIds.size
    || edge.trackIds?.some((trackId) => allowedTrackIds.has(trackId))
  ));
  if (!adjacency.has(origin.id)) return null;
  const distance = new Map([[origin.id, 0]]);
  const previous = new Map();
  const pending = new Set(adjacency.keys());
  let reachedId = null;

  while (pending.size) {
    let currentId = null;
    let currentDistance = Infinity;
    pending.forEach((stationId) => {
      const candidate = distance.get(stationId) ?? Infinity;
      if (candidate < currentDistance) {
        currentId = stationId;
        currentDistance = candidate;
      }
    });
    if (currentId === null || !Number.isFinite(currentDistance)) break;
    pending.delete(currentId);
    if (destinationIds.has(currentId)) {
      reachedId = currentId;
      break;
    }

    edgesFrom(currentId).forEach((edge) => {
      if (!pending.has(edge.to.id)) return;
      const candidate = currentDistance + edge.length;
      if (candidate >= (distance.get(edge.to.id) ?? Infinity)) return;
      distance.set(edge.to.id, candidate);
      previous.set(edge.to.id, { fromId: currentId, edge });
    });
  }

  if (!reachedId) return null;
  const steps = [];
  let currentId = reachedId;
  while (currentId !== origin.id) {
    const entry = previous.get(currentId);
    if (!entry) return null;
    steps.unshift(entry.edge);
    currentId = entry.fromId;
  }

  return {
    origin,
    destination: destinations.find((station) => station.id === reachedId),
    steps,
    totalLength: steps.reduce((total, step) => total + step.length, 0),
  };
}
