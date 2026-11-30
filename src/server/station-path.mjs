// A three-station window is already discounted for sharp turns, so it cannot be
// held to the floor for a single pair: 0.7 of it keeps the turn check meaningful
// (a window never scores below 0.65 of its weaker pair) without ending most routes
// at two stations.
const WINDOW_FLOOR_RATIO = 0.7;

function normalize(vector) {
  const length = Math.hypot(...vector);
  return length ? vector.map((value) => value / length) : [...vector];
}

function cosineSimilarity(first, second) {
  return Math.max(-1, Math.min(1, first.reduce(
    (sum, value, index) => sum + value * second[index],
    0,
  )));
}

function cosineDistance(first, second) {
  return 1 - cosineSimilarity(first, second);
}

function medoidIndex(vectors) {
  let bestIndex = 0;
  let bestDistance = Infinity;
  vectors.forEach((vector, index) => {
    const distance = vectors.reduce((sum, other) => sum + cosineDistance(vector, other), 0);
    if (distance < bestDistance) {
      bestIndex = index;
      bestDistance = distance;
    }
  });
  return bestIndex;
}

export function aggregateStationEmbedding(articleEmbeddings) {
  if (!articleEmbeddings.length) throw new Error("A station needs at least one article embedding.");
  const dimensions = articleEmbeddings[0].length;
  if (!dimensions || articleEmbeddings.some((vector) => vector.length !== dimensions)) {
    throw new Error("Station article embeddings must have matching dimensions.");
  }
  const normalized = articleEmbeddings.map(normalize);
  return normalized[medoidIndex(normalized)];
}

function stationOrder(first, second) {
  return first.time - second.time || first.id.localeCompare(second.id);
}

function compoundStations(stations, connections = []) {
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
  const join = (firstId, secondId) => {
    const firstRoot = find(firstId);
    const secondRoot = find(secondId);
    if (firstRoot !== secondRoot) parent.set(secondRoot, firstRoot);
  };

  connections.forEach(({ source, target }) => {
    if (stationById.has(source) && stationById.has(target) && source !== target) {
      join(source, target);
    }
  });

  const membersByRoot = new Map();
  stations.forEach((station) => {
    const root = find(station.id);
    membersByRoot.set(root, [...(membersByRoot.get(root) ?? []), station]);
  });

  return [...membersByRoot.values()].map((members) => {
    const orderedMembers = [...members].sort(stationOrder);
    const memberIds = new Set(orderedMembers.map(({ id }) => id));
    const internalConnections = connections
      .filter(({ source, target }) => memberIds.has(source) && memberIds.has(target))
      .map(({ source, target }) => ({ source, target }));
    if (orderedMembers.length === 1) {
      return {
        ...orderedMembers[0],
        memberStations: orderedMembers,
        internalConnections,
      };
    }

    const articleMembers = orderedMembers.flatMap((station) =>
      station.articleIds.map((articleId, index) => ({
        articleId,
        embedding: station.articleEmbeddings[index],
      }))
    );
    const representativeIndex = medoidIndex(articleMembers.map(({ embedding }) => embedding));
    return {
      id: `compound:${orderedMembers.map(({ id }) => id).sort().join("+")}`,
      time: orderedMembers.reduce((sum, station) => sum + station.time, 0) / orderedMembers.length,
      articleIds: articleMembers.map(({ articleId }) => articleId),
      articleEmbeddings: articleMembers.map(({ embedding }) => embedding),
      embedding: articleMembers[representativeIndex].embedding,
      representativeArticleId: articleMembers[representativeIndex].articleId,
      memberStations: orderedMembers,
      internalConnections,
    };
  }).sort(stationOrder);
}

function closestMemberStation(compound, neighborEmbedding) {
  if (!neighborEmbedding) return compound.memberStations[0];
  return [...compound.memberStations].sort((first, second) =>
    cosineDistance(first.embedding, neighborEmbedding)
      - cosineDistance(second.embedding, neighborEmbedding)
    || stationOrder(first, second)
  )[0];
}

function internalConnectorPath(compound, entry, exit) {
  if (entry.id === exit.id) return [entry];
  const stationById = new Map(compound.memberStations.map((station) => [station.id, station]));
  const adjacency = new Map(compound.memberStations.map((station) => [station.id, []]));
  compound.internalConnections.forEach(({ source, target }) => {
    adjacency.get(source)?.push(target);
    adjacency.get(target)?.push(source);
  });
  adjacency.forEach((neighbors) => neighbors.sort((firstId, secondId) =>
    stationOrder(stationById.get(firstId), stationById.get(secondId))
  ));

  const previous = new Map([[entry.id, null]]);
  const queue = [entry.id];
  while (queue.length && !previous.has(exit.id)) {
    const current = queue.shift();
    (adjacency.get(current) ?? []).forEach((neighbor) => {
      if (previous.has(neighbor)) return;
      previous.set(neighbor, current);
      queue.push(neighbor);
    });
  }
  if (!previous.has(exit.id)) return [entry, exit];
  const ids = [];
  for (let current = exit.id; current != null; current = previous.get(current)) ids.push(current);
  return ids.reverse().map((id) => stationById.get(id));
}

function expandCompoundRoute(route) {
  const stationIds = [];
  const representativeArticleIds = [];
  const edges = [];
  const compounds = route.stations.map((compound) => ({
    id: compound.id,
    stationIds: compound.memberStations.map(({ id }) => id),
    representativeArticleId: compound.representativeArticleId,
    articleIds: [
      compound.representativeArticleId,
      ...compound.articleIds.filter((articleId) => (
        articleId !== compound.representativeArticleId
      )),
    ],
  }));
  let previousExit = null;

  route.stations.forEach((compound, index) => {
    const previousCompound = route.stations[index - 1] ?? null;
    const nextCompound = route.stations[index + 1] ?? null;
    const entry = closestMemberStation(
      compound,
      previousCompound?.embedding ?? nextCompound?.embedding ?? null,
    );
    const exit = closestMemberStation(
      compound,
      nextCompound?.embedding ?? previousCompound?.embedding ?? null,
    );
    const internalPath = internalConnectorPath(compound, entry, exit);

    if (previousExit) {
      edges.push({
        source: previousExit.id,
        target: internalPath[0].id,
        distance: round(cosineDistance(previousExit.embedding, internalPath[0].embedding)),
        kind: "route",
      });
    }
    internalPath.forEach((station, stationIndex) => {
      if (stationIndex) {
        const previous = internalPath[stationIndex - 1];
        edges.push({
          source: previous.id,
          target: station.id,
          distance: round(cosineDistance(previous.embedding, station.embedding)),
          kind: "compound-connector",
        });
      }
      stationIds.push(station.id);
      representativeArticleIds.push(station.representativeArticleId);
    });
    previousExit = internalPath.at(-1);
  });

  return {
    stationIds,
    representativeArticleIds,
    compounds,
    edges,
    score: {
      coverage: round(route.coverage),
      weakestCoherence: round(route.weakestCoherence),
      averageCoherence: round(route.averageCoherence),
      distance: round(route.distance),
      span: route.span,
      stationCount: stationIds.length,
      compoundStationCount: route.stations.length,
    },
  };
}

function round(value) {
  return Number(value.toFixed(6));
}

function quantile(values, ratio) {
  if (!values.length) return 1;
  const ordered = [...values].sort((first, second) => first - second);
  const position = (ordered.length - 1) * ratio;
  const lower = Math.floor(position);
  const fraction = position - lower;
  return ordered[lower] + (ordered[lower + 1] - ordered[lower] || 0) * fraction;
}

function inferCoherenceFloor(stations) {
  const bestEarlierSimilarities = stations.slice(1).map((station, index) =>
    Math.max(...stations.slice(0, index + 1).map((earlier) =>
      cosineSimilarity(earlier.embedding, station.embedding)
    ))
  );
  return Math.max(0.35, Math.min(0.72, quantile(bestEarlierSimilarities, 0.25) - 0.05));
}

function windowCoherence(previous, current, next) {
  const weakestPair = Math.min(
    cosineSimilarity(previous.embedding, current.embedding),
    cosineSimilarity(current.embedding, next.embedding),
  );
  const acceleration = Math.hypot(...next.embedding.map((value, index) =>
    value - 2 * current.embedding[index] + previous.embedding[index]
  ));
  const smoothness = 1 - Math.min(1, acceleration / 2);
  return weakestPair * (0.65 + 0.35 * smoothness);
}

function routeCoverage(path, corpus) {
  // ponytail: rescore exactly; cache marginal gains only if route search becomes a measured bottleneck.
  const selected = path.flatMap((station) => station.articleEmbeddings);
  return corpus.reduce((sum, vector) => sum + Math.max(
    0,
    ...selected.map((candidate) => cosineSimilarity(vector, candidate)),
  ), 0) / corpus.length;
}

function comparePaths(first, second) {
  return second.coverage - first.coverage
    || second.weakestCoherence - first.weakestCoherence
    || second.averageCoherence - first.averageCoherence
    || second.span - first.span
    || first.distance - second.distance
    || first.signature.localeCompare(second.signature);
}

function mapCoverage(routes, corpus) {
  return routes.length
    ? routeCoverage(routes.flatMap(({ stations }) => stations), corpus)
    : 0;
}

function mapConnectivity(routes) {
  const stationSets = routes.map(({ stations }) => new Set(stations.map(({ id }) => id)));
  let intersections = 0;
  stationSets.forEach((stationIds, index) => {
    for (let other = index + 1; other < stationSets.length; other += 1) {
      if ([...stationIds].some((id) => stationSets[other].has(id))) intersections += 1;
    }
  });
  return intersections;
}

function selectCoverageRoutes(candidates, corpus, maxRoutes, minMarginalCoverage) {
  const selected = [];
  const used = new Set();
  let coverage = 0;
  while (selected.length < maxRoutes) {
    const choice = candidates.filter(({ signature }) => !used.has(signature)).map((candidate) => {
      const nextCoverage = mapCoverage([...selected, candidate], corpus);
      return { candidate, nextCoverage, gain: nextCoverage - coverage };
    }).sort((first, second) =>
      second.gain - first.gain || comparePaths(first.candidate, second.candidate)
    )[0];
    if (!choice || (selected.length && choice.gain < coverage * minMarginalCoverage)) break;
    selected.push(choice.candidate);
    used.add(choice.candidate.signature);
    coverage = choice.nextCoverage;
  }
  return selected;
}

function improveConnectivity(routes, candidates, corpus, coverageSlack) {
  if (routes.length < 2) return { routes, moves: 0 };
  const minimumCoverage = mapCoverage(routes, corpus) * (1 - coverageSlack);
  let current = routes;
  let moves = 0;
  while (true) {
    const connectivity = mapConnectivity(current);
    let best = null;
    current.forEach((_, routeIndex) => {
      const otherSignatures = new Set(current
        .filter((__, index) => index !== routeIndex)
        .map(({ signature }) => signature));
      candidates.forEach((candidate) => {
        if (otherSignatures.has(candidate.signature)) return;
        const proposal = current.with(routeIndex, candidate);
        const proposalCoverage = mapCoverage(proposal, corpus);
        const proposalConnectivity = mapConnectivity(proposal);
        if (proposalCoverage < minimumCoverage || proposalConnectivity <= connectivity) return;
        if (!best
          || proposalConnectivity > best.connectivity
          || (proposalConnectivity === best.connectivity && proposalCoverage > best.coverage)
          || (proposalConnectivity === best.connectivity
            && proposalCoverage === best.coverage
            && candidate.signature < best.candidate.signature)) {
          best = {
            candidate,
            connectivity: proposalConnectivity,
            coverage: proposalCoverage,
            routes: proposal,
          };
        }
      });
    });
    if (!best) break;
    current = best.routes;
    moves += 1;
  }
  return { routes: current, moves };
}

function routeResult(route) {
  return expandCompoundRoute(route);
}

function extendPath(path, station, corpus, coherenceFloor, windowFloor) {
  const current = path.stations.at(-1);
  const pairCoherence = cosineSimilarity(current.embedding, station.embedding);
  const coherence = path.stations.length > 1
    ? windowCoherence(path.stations.at(-2), current, station)
    : pairCoherence;
  if (pairCoherence < coherenceFloor || (path.stations.length > 1 && coherence < windowFloor)) return null;

  const stations = [...path.stations, station];
  const edges = [...path.edges, {
    source: current.id,
    target: station.id,
    distance: round(1 - pairCoherence),
  }];
  const coherenceSum = path.coherenceSum + coherence;
  return {
    stations,
    edges,
    coverage: routeCoverage(stations, corpus),
    weakestCoherence: Math.min(path.weakestCoherence, coherence),
    averageCoherence: coherenceSum / edges.length,
    coherenceSum,
    distance: path.distance + 1 - pairCoherence,
    span: station.time - stations[0].time,
    signature: stations.map(({ id }) => id).join("\u0000"),
  };
}

/**
 * Search for a coherent, high-coverage chronological story route. Stations use
 * a real member (the medoid) as their semantic representative, while coverage
 * rewards routes that explain all article embeddings rather than merely being long.
 */
export function findLongestStationPath(stations, embeddingsByArticleId, options = {}) {
  const beamWidth = options.beamWidth ?? 64;
  const maxStations = options.maxStations ?? 8;
  const maxRoutes = options.maxRoutes ?? 1;
  const minMarginalCoverage = options.minMarginalCoverage ?? 0.2;
  const coverageSlack = options.coverageSlack ?? 0.02;
  const articleEmbeddings = new Map();
  const preparedStations = stations.map((station) => {
    const members = station.articleIds.map((articleId) => {
      const vector = embeddingsByArticleId.get(articleId);
      if (!vector) throw new Error(`Missing embedding for article ${articleId}.`);
      const embedding = normalize(vector);
      articleEmbeddings.set(articleId, embedding);
      return { articleId, embedding };
    });
    const representativeIndex = medoidIndex(members.map(({ embedding }) => embedding));
    return {
      ...station,
      articleEmbeddings: members.map(({ embedding }) => embedding),
      embedding: members[representativeIndex].embedding,
      representativeArticleId: members[representativeIndex].articleId,
    };
  });
  const ordered = compoundStations(preparedStations, options.connections);

  const coherenceFloor = options.coherenceFloor ?? inferCoherenceFloor(ordered);
  const windowFloor = options.windowFloor ?? coherenceFloor * WINDOW_FLOOR_RATIO;
  const corpus = [...articleEmbeddings.values()];
  let beam = ordered.map((station, index) => ({
    stations: [station],
    edges: [],
    coverage: routeCoverage([station], corpus),
    weakestCoherence: 1,
    averageCoherence: 1,
    coherenceSum: 0,
    distance: 0,
    span: 0,
    signature: station.id,
    lastIndex: index,
  }));
  const candidates = beam.filter(({ stations: [station] }) => station.memberStations.length > 1);
  let candidateCount = 0;

  for (let length = 2; length <= Math.min(maxStations, ordered.length); length += 1) {
    const extensions = [];
    beam.forEach((path) => {
      for (let index = path.lastIndex + 1; index < ordered.length; index += 1) {
        const extended = extendPath(path, ordered[index], corpus, coherenceFloor, windowFloor);
        if (extended) extensions.push({ ...extended, lastIndex: index });
      }
    });
    if (!extensions.length) break;
    candidateCount += extensions.length;
    beam = extensions.sort(comparePaths).slice(0, beamWidth);
    candidates.push(...beam);
  }

  const coverageRoutes = selectCoverageRoutes(
    candidates.sort(comparePaths),
    corpus,
    maxRoutes,
    minMarginalCoverage,
  );
  const connected = improveConnectivity(coverageRoutes, candidates, corpus, coverageSlack);
  const routeResults = connected.routes.map(routeResult);
  const best = routeResults[0];
  return {
    stationIds: best?.stationIds ?? [],
    representativeArticleIds: best?.representativeArticleIds ?? [],
    compounds: best?.compounds ?? [],
    edges: best?.edges ?? [],
    predecessorEdges: best?.edges ?? [],
    score: best?.score ?? null,
    routes: routeResults,
    mapScore: {
      coverage: round(mapCoverage(connected.routes, corpus)),
      connectivity: mapConnectivity(connected.routes),
      routeCount: connected.routes.length,
    },
    diagnostics: {
      algorithm: "coherent-coverage-connectivity-v3",
      coherenceWindow: 3,
      coherenceFloor: round(coherenceFloor),
      windowFloor: round(windowFloor),
      beamWidth,
      maxStations,
      maxRoutes,
      minMarginalCoverage,
      coverageSlack,
      candidateCount,
      connectivityMoves: connected.moves,
      inputStationCount: preparedStations.length,
      compoundStationCount: ordered.length,
    },
  };
}
