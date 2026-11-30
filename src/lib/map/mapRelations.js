function colorValue(color, fallback = "#30303a") {
  if (!color) return fallback;
  if (typeof color === "string") return color;
  return color.toCSS?.(true) ?? color.toCSS?.() ?? fallback;
}

const CONNECTED_RELATION_COLOR = "#30303a";

export function selectedArticleAtStation(selectedArticle, stationArticleIds = []) {
  return selectedArticle?.id && stationArticleIds.includes(selectedArticle.id)
    ? selectedArticle
    : null;
}

function edgeId(firstId, secondId) {
  return [firstId, secondId].sort().join("\u0000");
}

function addTrackMembership(memberships, station, track) {
  if (!station?.id) return;
  if (!memberships.has(station.id)) memberships.set(station.id, new Map());
  memberships.get(station.id).set(track.id, {
    id: track.id,
    color: colorValue(track.segmentStyle?.strokeColor),
  });
}

export function createRelationBarSegments(relation) {
  const tracks = relation?.tracks ?? [];
  const uniqueTracks = new Map();
  tracks.forEach((track) => {
    if (!track?.id || uniqueTracks.has(track.id)) return;
    uniqueTracks.set(track.id, {
      id: track.id,
      color: colorValue(track.color, CONNECTED_RELATION_COLOR),
    });
  });
  if (uniqueTracks.size) return [...uniqueTracks.values()];
  return relation?.connected
    ? [{ id: "connected", color: CONNECTED_RELATION_COLOR }]
    : [];
}

export function createMapRelationsSnapshot(map) {
  if (!map) return null;
  const stations = new Map();
  map.stations().forEach((station) => {
    if (!station?.id || station.interactive === false || stations.has(station.id)) return;
    stations.set(station.id, station);
  });

  const trackById = new Map((map.tracks ?? []).map((track) => [track.id, track]));
  const memberships = new Map();
  const edges = new Map();
  const addEdge = (stationA, stationB, kind, trackIds = []) => {
    if (!stationA?.id || !stationB?.id || stationA.id === stationB.id) return;
    const id = edgeId(stationA.id, stationB.id);
    const current = edges.get(id) ?? {
      id,
      stationA: stationA.id,
      stationB: stationB.id,
      kinds: new Set(),
      trackIds: new Set(),
    };
    current.kinds.add(kind);
    trackIds.filter(Boolean).forEach((trackId) => current.trackIds.add(trackId));
    edges.set(id, current);
  };

  (map.tracks ?? []).filter((track) => !["display-context", "frame-context"].includes(track.role))
    .forEach((track) => {
      track.segments.forEach((segment) => {
        addTrackMembership(memberships, segment.stationA, track);
        addTrackMembership(memberships, segment.stationB, track);
        addEdge(segment.stationA, segment.stationB, "track", [track.id]);
      });
    });

  (map.connections ?? []).forEach((connection) => {
    const trackIds = connection.relatedLinkIds ?? [];
    trackIds.forEach((trackId) => {
      const track = trackById.get(trackId);
      if (!track) return;
      addTrackMembership(memberships, connection.stationA, track);
      addTrackMembership(memberships, connection.stationB, track);
    });
    addEdge(connection.stationA, connection.stationB, "connector", trackIds);
  });

  const stationSnapshots = [...stations.values()].map((station) => ({
    id: station.id,
    name: station.name,
    articleIds: [...new Set(
      station.articleIds?.length
        ? station.articleIds
        : station.articleId
          ? [station.articleId]
          : [],
    )],
    readerArticleIds: [...new Set(
      station.readerArticleIds?.length
        ? station.readerArticleIds
        : station.articleIds?.length
          ? station.articleIds
          : station.articleId
            ? [station.articleId]
            : [],
    )],
    representativeArticleId: station.representativeArticleId ?? null,
    compoundId: station.compoundId ?? null,
    timestamp: station.timestamp ?? null,
    timeRange: Array.isArray(station.timeRange) ? [...station.timeRange] : null,
    position: {
      x: station.position.x,
      y: station.position.y,
    },
    tracks: [...(memberships.get(station.id)?.values() ?? [])],
  }));
  const edgeSnapshots = [...edges.values()].map((edge) => ({
    ...edge,
    kinds: [...edge.kinds],
    trackIds: [...edge.trackIds],
  }));
  const routeEdges = edgeSnapshots.filter((edge) => edge.trackIds.length);
  const connectedStationIds = new Set(routeEdges.flatMap((edge) => [
    edge.stationA,
    edge.stationB,
  ]));
  const articleRelations = {};
  stationSnapshots.forEach((station) => {
    station.articleIds.forEach((articleId) => {
      articleRelations[articleId] = {
        stationId: station.id,
        tracked: station.tracks.length > 0,
        connected: connectedStationIds.has(station.id),
        tracks: station.tracks,
      };
    });
  });

  return {
    stations: stationSnapshots,
    edges: routeEdges,
    articles: articleRelations,
  };
}

function stationTime(station) {
  const timestamp = Date.parse(station?.timestamp);
  if (Number.isFinite(timestamp)) return timestamp;
  const range = station?.timeRange?.map(Date.parse).filter(Number.isFinite) ?? [];
  if (range.length) return range.reduce((sum, value) => sum + value, 0) / range.length;
  return Number.isFinite(station?.position?.x) ? station.position.x : 0;
}

export function mapReaderContext(snapshot, articleId) {
  if (!snapshot || !articleId) return null;
  const stationId = snapshot.articles?.[articleId]?.stationId;
  const station = snapshot.stations.find((candidate) => candidate.id === stationId);
  if (!station) return null;
  const stationById = new Map(snapshot.stations.map((candidate) => [
    candidate.id,
    candidate,
  ]));
  const trackById = new Map(snapshot.stations.flatMap((candidate) => (
    candidate.tracks ?? []
  )).map((track) => [track.id, track]));
  const currentTime = stationTime(station);
  const neighbors = [];
  snapshot.edges.forEach((edge) => {
    const otherId = edge.stationA === station.id
      ? edge.stationB
      : edge.stationB === station.id
        ? edge.stationA
        : null;
    const other = stationById.get(otherId);
    if (!other?.tracks?.length || !edge.trackIds?.length) return;
    const otherTime = stationTime(other);
    const direction = otherTime < currentTime
      || (otherTime === currentTime && other.position.x < station.position.x)
      ? "previous"
      : "next";
    edge.trackIds.forEach((trackId) => {
      const track = trackById.get(trackId);
      neighbors.push({
        id: `${other.id}:${trackId}`,
        direction,
        arrow: direction === "previous" ? "←" : "→",
        time: otherTime,
        station: other,
        edgeKinds: edge.kinds,
        trackIds: [trackId],
        routeColor: track?.color ?? CONNECTED_RELATION_COLOR,
      });
    });
  });
  neighbors.sort((first, second) =>
    Number(first.direction === "next") - Number(second.direction === "next")
    || (first.direction === "previous" ? second.time - first.time : first.time - second.time)
    || first.station.id.localeCompare(second.station.id)
  );
  return {
    station,
    neighbors,
  };
}
