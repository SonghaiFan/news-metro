import { ARTICLE_MAP_BOUNDS } from "@/domain/frameCoordinates.js";
import { stationCoverImageUrl } from "./stationCoverImage.js";
import { layoutGridForResolution, snapMapPoint } from "./layoutGrid.js";

const TRACK_STYLE = {
  strokeColor: "#0101fd",
  strokeWidth: 6,
  selectionColor: "#0101fd",
  fullySelected: false,
};

const STATION_STYLE = {
  strokeColor: "#30303a",
  strokeWidth: 2,
  fillColor: "#ffffff",
  stationRadius: 8,
  selectionColor: "#30303a",
  fullySelected: false,
};

const PRECISE_SEMANTIC_COORDINATE_MODEL = Object.freeze({
  x: "publication-time",
  y: "semantic-score",
  yMutable: false,
});

export const TRACK_COLORS = Object.freeze([
  "#0101fd",
  "#ff0101",
  "#fff001",
  "#30303a",
  "#0101fd",
  "#ff0101",
]);

/** Selects the route annotations that explain its journey without repeating every stop. */
export function routeAnnotationStationIds(stations) {
  if (!stations.length) return [];
  const start = stations[0];
  const end = stations.at(-1);
  const semanticPeak = stations.reduce((currentPeak, station) => (
    Math.abs(station.semanticY ?? 0) > Math.abs(currentPeak.semanticY ?? 0)
      ? station
      : currentPeak
  ), start);
  return [...new Set([start.id, semanticPeak.id, end.id])];
}

function resolutionScaledStyles(resolutionZoom) {
  const scale = 1 / Math.max(
    0.1,
    Number.isFinite(resolutionZoom) ? resolutionZoom : 1,
  );
  return {
    track: {
      ...TRACK_STYLE,
      strokeWidth: TRACK_STYLE.strokeWidth * scale,
    },
    station: {
      ...STATION_STYLE,
      strokeWidth: STATION_STYLE.strokeWidth * scale,
      stationRadius: STATION_STYLE.stationRadius * scale,
      screenSpaceScale: scale,
    },
  };
}

function stationDistance(first, second) {
  if (typeof first.center?.getDistance === "function") {
    return first.center.getDistance(second.center);
  }
  return Math.hypot(
    first.center.x - second.center.x,
    first.center.y - second.center.y,
  );
}

function stationOrder(first, second) {
  return first.time - second.time || String(first.id).localeCompare(String(second.id));
}

function connectorComponents(stations, connectors) {
  const stationById = new Map(stations.map((station) => [station.id, station]));
  const parent = new Map(stations.map((station) => [station.id, station.id]));
  const find = (id) => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root);
    while (parent.get(id) !== id) {
      const next = parent.get(id);
      parent.set(id, root);
      id = next;
    }
    return root;
  };
  connectors.forEach(([first, second]) => {
    if (!stationById.has(first.id) || !stationById.has(second.id)) return;
    const firstRoot = find(first.id);
    const secondRoot = find(second.id);
    if (firstRoot !== secondRoot) parent.set(secondRoot, firstRoot);
  });
  const membersByRoot = new Map();
  stations.forEach((station) => {
    const root = find(station.id);
    membersByRoot.set(root, [...(membersByRoot.get(root) ?? []), station]);
  });
  const components = [...membersByRoot.entries()].map(([id, members]) => ({
    id,
    members: members.sort(stationOrder),
  }));
  const componentByStationId = new Map(components.flatMap((component) => (
    component.members.map((station) => [station.id, component])
  )));
  return { components, componentByStationId };
}

function closestCompoundPort(compound, neighbor) {
  return [...compound.members].sort((first, second) => {
    const firstDistance = Math.min(...neighbor.members.map((station) => (
      stationDistance(first, station)
    )));
    const secondDistance = Math.min(...neighbor.members.map((station) => (
      stationDistance(second, station)
    )));
    return firstDistance - secondDistance || stationOrder(first, second);
  })[0];
}

function connectorPath(compound, entry, exit, connectors) {
  if (entry.id === exit.id) return [entry];
  const memberIds = new Set(compound.members.map(({ id }) => id));
  const stationById = new Map(compound.members.map((station) => [station.id, station]));
  const adjacency = new Map(compound.members.map((station) => [station.id, []]));
  connectors.forEach(([first, second]) => {
    if (!memberIds.has(first.id) || !memberIds.has(second.id)) return;
    adjacency.get(first.id).push(second.id);
    adjacency.get(second.id).push(first.id);
  });
  adjacency.forEach((neighbors) => neighbors.sort((firstId, secondId) => (
    stationOrder(stationById.get(firstId), stationById.get(secondId))
  )));
  const previous = new Map([[entry.id, null]]);
  const queue = [entry.id];
  while (queue.length && !previous.has(exit.id)) {
    const current = queue.shift();
    (adjacency.get(current) ?? []).forEach((neighborId) => {
      if (previous.has(neighborId)) return;
      previous.set(neighborId, current);
      queue.push(neighborId);
    });
  }
  if (!previous.has(exit.id)) return [entry, exit];
  const ids = [];
  for (let current = exit.id; current != null; current = previous.get(current)) {
    ids.push(current);
  }
  return ids.reverse().map((id) => stationById.get(id));
}

// Presets are compiled as ordered station lists, while Frame connectors define
// compound stops. Visit each compound once and use its connector graph only for
// the internal entry-to-exit journey, never to bounce A -> B -> A -> B.
export function collapsePathToCompoundVisits(stations, connectors, pathStations) {
  if (!pathStations.length || !connectors.length) {
    return createOrderedDisplayPath(stations, pathStations.map(({ id }) => id));
  }
  const { componentByStationId } = connectorComponents(stations, connectors);
  const compounds = [];
  const seen = new Set();
  pathStations.forEach((station) => {
    const compound = componentByStationId.get(station.id);
    if (!compound || seen.has(compound.id)) return;
    seen.add(compound.id);
    compounds.push(compound);
  });

  const orderedStations = [];
  const edges = [];
  let previousExit = null;
  compounds.forEach((compound, index) => {
    const previousCompound = compounds[index - 1] ?? null;
    const nextCompound = compounds[index + 1] ?? null;
    const fallback = pathStations.find((station) => (
      componentByStationId.get(station.id)?.id === compound.id
    )) ?? compound.members[0];
    const entry = previousCompound
      ? closestCompoundPort(compound, previousCompound)
      : nextCompound
        ? closestCompoundPort(compound, nextCompound)
        : fallback;
    const exit = nextCompound
      ? closestCompoundPort(compound, nextCompound)
      : entry;
    const internalStations = connectorPath(compound, entry, exit, connectors);
    if (previousExit) {
      edges.push({
        source: previousExit.id,
        target: internalStations[0].id,
        distance: null,
        kind: "route",
      });
    }
    internalStations.forEach((station, stationIndex) => {
      if (stationIndex) {
        edges.push({
          source: internalStations[stationIndex - 1].id,
          target: station.id,
          distance: null,
          kind: "compound-connector",
        });
      }
      orderedStations.push(station);
    });
    previousExit = internalStations.at(-1);
  });
  return { stations: orderedStations, edges };
}

export async function findLongestDisplayPath(stations, connectorsOrFetch = [], fetchImpl = fetch) {
  const connectors = Array.isArray(connectorsOrFetch) ? connectorsOrFetch : [];
  const requestFetch = typeof connectorsOrFetch === "function" ? connectorsOrFetch : fetchImpl;
  const response = await requestFetch("/api/articles/path", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      stations: stations.map((station) => ({
        id: station.id,
        time: station.time,
        articles: station.members.map(({ article }) => ({
          id: article.id,
          embeddingText: article.embeddingText,
        })),
      })),
      connections: connectors.map(([source, target]) => ({
        source: source.id,
        target: target.id,
      })),
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 404) {
    throw new Error("Path API is unavailable. Restart npm run dev to load the current API server.");
  }
  if (!response.ok) throw new Error(payload.error ?? `Path request failed with status ${response.status}.`);
  const stationById = new Map(stations.map((station) => [station.id, station]));
  const path = (payload.stationIds ?? []).map((id) => stationById.get(id));
  if (path.some((station) => !station)) throw new Error("Path response referenced a station outside this frame.");
  return {
    stations: path,
    edges: payload.edges ?? [],
    representativeArticleIds: payload.representativeArticleIds ?? [],
    compounds: payload.compounds ?? [],
  };
}

function displayStationData(
  station,
  pathStationIds,
  compound = null,
  labelAvoidanceAxisY = null,
  layoutGrid = null,
) {
  const timestamps = station.members
    .map(({ article }) => article.timestamp)
    .filter(Boolean)
    .sort();
  const parent = station.members.length > 1;
  const localArticleIds = stationArticleIds(station);
  const availableArticleIds = new Set(compound?.availableArticleIds ?? localArticleIds);
  const pathRepresentativeArticleId = availableArticleIds.has(compound?.representativeArticleId)
    ? compound.representativeArticleId
    : localArticleIds[0] ?? null;
  const representativeArticle = station.members
    .map(({ article }) => article)
    .find((article) => availableArticleIds.has(article.id) && stationCoverImageUrl(article))
    ?? station.members.find(({ article }) => article.id === pathRepresentativeArticleId)?.article
    ?? station.members.find(({ article }) => availableArticleIds.has(article.id))?.article
    ?? null;
  const representativeArticleId = representativeArticle?.id ?? null;
  const eligibleArticleIds = localArticleIds.filter((articleId) => (
    availableArticleIds.has(articleId)
  ));
  const readerArticleIds = [
    representativeArticleId,
    ...eligibleArticleIds.filter((articleId) => articleId !== representativeArticleId),
  ].filter(Boolean);
  const position = snapMapPoint(station.center, layoutGrid);
  return {
    position,
    id: station.id,
    name: parent ? `${station.members.length} articles` : station.members[0].article.title,
    offsetFactor: null,
    textPositionRel: null,
    textPositionManual: false,
    textPositionAnchor: null,
    kind: "major",
    nodeId: station.id,
    articleId: parent ? null : representativeArticleId,
    articleIds: localArticleIds,
    readerArticleIds,
    representativeArticleId,
    compoundId: compound?.id ?? null,
    parentMajorId: null,
    timestamp: timestamps[0] ?? null,
    annotationDate: representativeArticle?.timestamp ?? null,
    annotationPublisher: representativeArticle?.publisher ?? null,
    annotationTitle: representativeArticle?.title ?? station.members[0]?.article.title ?? "",
    annotationAdditionalArticleCount: Math.max(0, station.members.length - 1),
    timeRange: timestamps.length ? [timestamps[0], timestamps.at(-1)] : null,
    semanticOffsetFactor: null,
    semanticY: station.semanticY,
    labelAvoidanceAxisY,
    lockedPositionY: position.y,
    timelineX: position.x,
    timelineXRange: [position.x, position.x],
    labelVisible: pathStationIds.has(station.id),
    labelMinimumDistance: 28,
    coverImageUrl: stationCoverImageUrl(representativeArticle),
    instanceRole: parent ? "display-parent" : "display-article",
    articleRepresentation: "station",
    badgeCount: parent ? station.members.length : null,
  };
}

function edgeKey(first, second) {
  return [first.id, second.id].sort().join("\u0000");
}

function stationArticleIds(station) {
  return station.members.map(({ article }) => article.id);
}

export function createDisplayPathDefinition(pathResult) {
  return {
    groups: pathResult.stations.map((station) => ({
      id: station.id,
      articleIds: stationArticleIds(station),
    })),
    edgeDistances: pathResult.edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      distance: edge.distance,
    })),
    compounds: (pathResult.compounds ?? []).map((compound) => ({
      id: compound.id,
      stationIds: [...(compound.stationIds ?? [])],
      representativeArticleId: compound.representativeArticleId ?? null,
      articleIds: [...(compound.articleIds ?? [])],
    })),
  };
}

export function createOrderedDisplayPath(stations, stationIds) {
  const stationById = new Map(stations.map((station) => [station.id, station]));
  const orderedStations = stationIds
    .map((id) => stationById.get(id))
    .filter(Boolean);
  return {
    stations: orderedStations,
    edges: orderedStations.slice(1).map((station, index) => ({
      source: orderedStations[index].id,
      target: station.id,
      distance: null,
    })),
  };
}

export function resolveDisplayPath(stations, definition) {
  const stationsByArticleId = new Map();
  stations.forEach((station) => {
    stationArticleIds(station).forEach((articleId) => {
      stationsByArticleId.set(articleId, station);
    });
  });
  const edgeDistance = new Map((definition.edgeDistances ?? []).map((edge) => [
    `${edge.source}\u0000${edge.target}`,
    edge.distance,
  ]));
  const ordered = [];
  const seen = new Set();

  definition.groups.forEach((group, groupIndex) => {
    const candidates = [...new Set(group.articleIds
      .map((articleId) => stationsByArticleId.get(articleId))
      .filter(Boolean))]
      .sort((first, second) =>
        first.time - second.time || String(first.id).localeCompare(String(second.id))
      );
    candidates.forEach((station) => {
      if (seen.has(station.id)) return;
      seen.add(station.id);
      ordered.push({ station, groupIndex });
    });
  });

  const edges = ordered.slice(1).map((entry, index) => {
    const previous = ordered[index];
    const sourceGroup = definition.groups[previous.groupIndex];
    const targetGroup = definition.groups[entry.groupIndex];
    return {
      source: previous.station.id,
      target: entry.station.id,
      distance: sourceGroup.id === targetGroup.id
        ? null
        : edgeDistance.get(`${sourceGroup.id}\u0000${targetGroup.id}`) ?? null,
    };
  });
  return {
    stations: ordered.map(({ station }) => station),
    edges,
    compounds: (definition.compounds ?? []).map((compound) => ({
      ...compound,
      stationIds: [...(compound.stationIds ?? [])],
      articleIds: [...(compound.articleIds ?? [])],
    })),
  };
}

export function createMultiTrackMetroModel(
  stations,
  connectors,
  trackResults,
  { resolutionZoom = 1, labelAvoidanceAxisY = ARTICLE_MAP_BOUNDS.top + (ARTICLE_MAP_BOUNDS.bottom - ARTICLE_MAP_BOUNDS.top) / 2 } = {},
) {
  // The same committed resolution defines collision topology and the base
  // world size of stations, connectors, routes, badges, and labels. Later
  // camera zoom therefore scales the complete map as one coherent object.
  const styles = resolutionScaledStyles(resolutionZoom);
  const layoutGrid = layoutGridForResolution(resolutionZoom);
  const normalizedTracks = trackResults.map((track, index) => ({
    id: track.id ?? `found-track-${index + 1}`,
    color: track.color ?? TRACK_COLORS[index % TRACK_COLORS.length],
    pathResult: track.pathResult,
  }));
  const pathStationIds = new Set(normalizedTracks.flatMap(({ pathResult }) =>
    routeAnnotationStationIds(pathResult.stations)
  ));
  const availableArticleIds = new Set(stations.flatMap(stationArticleIds));
  const compoundByStationId = new Map();
  normalizedTracks.forEach(({ pathResult }) => {
    (pathResult.compounds ?? []).forEach((compound) => {
      const compoundArticleIds = (compound.articleIds ?? []).filter((articleId) => (
        availableArticleIds.has(articleId)
      ));
      if (!compoundArticleIds.length) return;
      const compoundArticleIdSet = new Set(compoundArticleIds);
      const runtimeCompound = {
        ...compound,
        articleIds: compoundArticleIds,
        availableArticleIds: compoundArticleIds,
      };
      stations.forEach((station) => {
        if (!stationArticleIds(station).some((articleId) => compoundArticleIdSet.has(articleId))) {
          return;
        }
        const current = compoundByStationId.get(station.id);
        if (!current || current.articleIds.length < runtimeCompound.articleIds.length) {
          compoundByStationId.set(station.id, runtimeCompound);
        }
      });
    });
  });
  const stationData = new Map(stations.map((station) => [
    station.id,
    displayStationData(
      station,
      pathStationIds,
      compoundByStationId.get(station.id),
      labelAvoidanceAxisY,
      layoutGrid,
    ),
  ]));
  const connectorEdges = new Set(connectors.map(([first, second]) =>
    edgeKey(first, second)
  ));
  const pathEdgeTracks = new Map();
  const trackData = normalizedTracks.map(({ id, color, pathResult }) => {
    const path = pathResult.stations;
    const edgeDistance = new Map(pathResult.edges.map((edge) => [
      `${edge.source}\u0000${edge.target}`,
      edge.distance,
    ]));
    const segments = path.slice(1).flatMap((station, index) => {
      const previous = path[index];
      const key = edgeKey(previous, station);
      if (!pathEdgeTracks.has(key)) pathEdgeTracks.set(key, []);
      pathEdgeTracks.get(key).push(id);
      if (connectorEdges.has(key)) return [];
      const first = stationData.get(previous.id);
      const second = stationData.get(station.id);
      return [{
        stationA: first,
        stationB: second,
        stationsUser: [first, second],
        stationsAuto: [],
        id: `${id}:segment:${encodeURIComponent(key)}`,
        role: "found-path",
        semanticLinkId: id,
        edgeType: "temporal-semantic",
        weight: edgeDistance.get(`${previous.id}\u0000${station.id}`) ?? null,
        label: null,
      }];
    });
    return {
      id,
      role: "found-path",
      segmentStyle: {
        ...styles.track,
        strokeColor: color,
        selectionColor: color,
      },
      stationStyle: styles.station,
      stations: [],
      segments,
    };
  });
  const articles = [...new Map(stations
    .flatMap((station) => station.members.map(({ article }) => [article.id, article])))
    .values()];

  return {
    initialTrackId: normalizedTracks[0]?.id ?? null,
    articleData: {
      articles,
      nodes: stations.map((station) => {
        const presentation = stationData.get(station.id);
        return {
          id: station.id,
          label: presentation.name,
          articles: station.members.map(({ article }) => article.id),
          time_range: presentation.timeRange,
          semanticY: presentation.semanticY,
        };
      }),
    },
    map: {
      layoutGrid,
      semantic: {
        version: 1,
        kind: "precise-article-semantic-map",
        coordinateModel: PRECISE_SEMANTIC_COORDINATE_MODEL,
      },
      tracks: [
        {
          id: "display-context",
          role: "display-context",
          segmentStyle: styles.track,
          stationStyle: styles.station,
          stations: [...stationData.values()],
          segments: [],
        },
        ...trackData,
      ],
      connections: connectors.map(([first, second], index) => ({
          stationA: first.id,
          stationB: second.id,
          id: `display-connector-${index}`,
          role: pathEdgeTracks.has(edgeKey(first, second))
            ? "found-path-connector"
            : "display-connector",
          semanticNodeId: null,
          fixedLength: stationDistance(first, second),
          relatedLinkIds: pathEdgeTracks.get(edgeKey(first, second)) ?? [],
        })),
    },
  };
}

export function createFoundPathMetroModel(
  stations,
  connectors,
  pathResult,
  options = {},
) {
  return createMultiTrackMetroModel(stations, connectors, [{
    id: "found-path",
    color: TRACK_COLORS[0],
    pathResult,
  }], options);
}
