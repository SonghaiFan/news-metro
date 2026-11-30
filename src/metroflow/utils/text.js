import paper from "paper";

// Cache for storing validated text positions
const textPositionCache = new Map();

function nearbyTrackWidth(station, paths, fallbackTrackWidth = 0) {
  const stationRadius = station.style.stationRadius ?? station.style.minorStationSize ?? 4;
  return paths.reduce((width, path) => {
    const strokeWidth = path.strokeWidth ?? 0;
    const nearestPoint = path.getNearestPoint(station.position);
    if (!nearestPoint || nearestPoint.getDistance(station.position) > stationRadius + strokeWidth * 1.5) {
      return width;
    }
    return Math.max(width, strokeWidth);
  }, fallbackTrackWidth);
}

function labelClearance(station, paths, fallbackTrackWidth = 0) {
  const radius = station.style.stationRadius ?? station.style.minorStationSize ?? 4;
  const stationStroke = station.style.strokeWidth ?? 0;
  const trackWidth = nearbyTrackWidth(station, paths, fallbackTrackWidth);
  return radius + stationStroke / 2 + trackWidth / 2 + 6
    + (station.labelMinimumDistance ?? 0) * (station.style.screenSpaceScale ?? 1);
}

function projectedHalfExtent(text, direction) {
  return Math.abs(direction.x) * text.bounds.width / 2
    + Math.abs(direction.y) * text.bounds.height / 2;
}

function offsetForDirection(text, direction, clearance, extraGap = 0) {
  const normalized = direction.normalize();
  return normalized.multiply(clearance + projectedHalfExtent(text, normalized) + extraGap);
}

function preferredLabelDirections(station) {
  const axisY = station.labelAvoidanceAxisY;
  const isUpperHalf = !Number.isFinite(axisY) || station.position.y < axisY;
  return isUpperHalf
    ? [new paper.Point(0, -1), new paper.Point(-1, -1), new paper.Point(1, -1), new paper.Point(-1, 0), new paper.Point(1, 0), new paper.Point(0, 1), new paper.Point(-1, 1), new paper.Point(1, 1)]
    : [new paper.Point(0, 1), new paper.Point(-1, 1), new paper.Point(1, 1), new paper.Point(-1, 0), new paper.Point(1, 0), new paper.Point(0, -1), new paper.Point(-1, -1), new paper.Point(1, -1)];
}

export function calculateTextPositions(text, station, paths = [], fallbackTrackWidth = 0) {
  const clearance = labelClearance(station, paths, fallbackTrackWidth);
  const w = text.bounds.width;
  const h = text.bounds.height;
  const trackWidth = nearbyTrackWidth(station, paths, fallbackTrackWidth);

  const cacheKey =
    `${station.id}-${clearance.toFixed(2)}-${trackWidth.toFixed(2)}-${w.toFixed(2)}-${h.toFixed(2)}`;
  if (textPositionCache.has(cacheKey)) {
    return textPositionCache.get(cacheKey);
  }

  const directions = preferredLabelDirections(station);
  const farGap = Math.max(14, clearance * 0.55);
  const positions = [0, farGap, farGap * 2, farGap * 3].flatMap((extraGap) =>
    directions.map((direction) => offsetForDirection(text, direction, clearance, extraGap))
  );

  textPositionCache.set(cacheKey, positions);
  return positions;
}

function setTextOffset(text, station, offset) {
  station.textPositionRel = offset;
  text.position = station.position.add(offset);
}

function manualAnchorDirection(anchor) {
  if (!anchor?.direction) return null;
  const direction = new paper.Point(anchor.direction.x, anchor.direction.y);
  return direction.length > 0.01 ? direction.normalize() : null;
}

function manualDistanceScale(anchor, minimumDistance) {
  return Math.max(1, anchor?.distanceScale ?? 1);
}

function applyManualTextPosition(
  text,
  station,
  paths,
  fallbackTrackWidth = 0,
  distanceScaleOverride = null,
) {
  const direction = manualAnchorDirection(station.textPositionAnchor);
  if (!direction) return false;
  const clearance = labelClearance(station, paths, fallbackTrackWidth);
  const minimumDistance = clearance + projectedHalfExtent(text, direction);
  const distanceScale = distanceScaleOverride ?? manualDistanceScale(
    station.textPositionAnchor,
    minimumDistance,
  );
  setTextOffset(text, station, direction.multiply(minimumDistance * distanceScale));
  return true;
}

export function setManualTextPosition(
  text,
  station,
  point,
  paths = [],
  fallbackTrackWidth = 0,
) {
  const desiredOffset = point.subtract(station.position);
  const direction = desiredOffset.length > 0.01
    ? desiredOffset.normalize()
    : new paper.Point(1, 0);
  const clearance = labelClearance(station, paths, fallbackTrackWidth);
  const minimumDistance = clearance + projectedHalfExtent(text, direction);
  station.textPositionManual = true;
  station.textPositionAnchor = {
    direction: { x: direction.x, y: direction.y },
    distanceScale: Math.max(1, desiredOffset.length / minimumDistance),
  };
  applyManualTextPosition(text, station, paths, fallbackTrackWidth);
}

function checkPathIntersection(text, path) {
  const clearance = text.bounds.expand(4 + (path.strokeWidth ?? 0) / 2);
  if (!clearance.intersects(path.strokeBounds)) return false;
  const nearestPoint = path.getNearestPoint(clearance.center);
  return nearestPoint ? clearance.contains(nearestPoint) : false;
}

function stationBounds(station) {
  const radius =
    (station.style.stationRadius ?? station.style.minorStationSize ?? 4)
    + (station.style.strokeWidth ?? 0)
    + 4;
  return new paper.Rectangle(
    station.position.subtract(new paper.Point(radius, radius)),
    new paper.Size(radius * 2, radius * 2),
  );
}

function collisionCounts(text, station, paths, stationObstacles, labelObstacles) {
  const labelBounds = text.bounds.expand(3);
  const path = paths.filter((candidate) => checkPathIntersection(text, candidate)).length;
  let labels = 0;
  let stations = labelBounds.intersects(stationBounds(station)) ? 1 : 0;
  labelObstacles.forEach((otherStation) => {
    if (otherStation === station) return;
    if (otherStation.textElement?.data?.labelPositioned
      && labelBounds.intersects(otherStation.textElement.bounds.expand(3))) labels += 1;
  });
  stationObstacles.forEach((otherStation) => {
    if (otherStation === station) return;
    if (labelBounds.intersects(stationBounds(otherStation))) stations += 1;
  });
  return { path, labels, stations };
}

function routeDirectionPenalty(text, station, paths) {
  const labelDirection = text.bounds.center.subtract(station.position);
  if (labelDirection.length < 0.01) return 0;
  const threshold = (station.style.stationRadius ?? 8) * 3;
  return paths.reduce((penalty, path) => {
    const startsHere = path.firstSegment.point.getDistance(station.position) < threshold;
    const endsHere = path.lastSegment.point.getDistance(station.position) < threshold;
    if (!startsHere && !endsHere) return penalty;
    const tangent = startsHere
      ? path.getTangentAt(0)
      : path.getTangentAt(path.length)?.multiply(-1);
    if (!tangent) return penalty;
    return penalty + Math.max(0, labelDirection.normalize().dot(tangent.normalize())) * 32;
  }, 0);
}

function timelineAxisPenalty(text, station) {
  const axisY = station.labelAvoidanceAxisY;
  if (!Number.isFinite(axisY)) return 0;
  const gap = 12 * (station.style.screenSpaceScale ?? 1);
  const bounds = text.bounds;
  return bounds.bottom >= axisY - gap && bounds.top <= axisY + gap
    ? 100_000
    : 0;
}

function hemispherePenalty(text, station) {
  const axisY = station.labelAvoidanceAxisY;
  if (!Number.isFinite(axisY)) return 0;
  const labelIsAboveStation = text.bounds.center.y < station.position.y;
  const stationIsAboveAxis = station.position.y < axisY;
  return labelIsAboveStation === stationIsAboveAxis ? 0 : 1_500;
}

function verticalAlignmentPenalty(text, station) {
  if (!Number.isFinite(station.labelAvoidanceAxisY)) return 0;
  return Math.abs(text.bounds.center.x - station.position.x) * 0.8;
}

function positionScore(
  text,
  station,
  position,
  positionIndex,
  paths,
  stationObstacles,
  labelObstacles,
) {
  text.position = station.position.add(position);
  const collisions = collisionCounts(text, station, paths, stationObstacles, labelObstacles);
  return {
    score:
      collisions.labels * 6000
      + collisions.stations * 5000
      + collisions.path * 4000
      + routeDirectionPenalty(text, station, paths)
      + timelineAxisPenalty(text, station)
      + hemispherePenalty(text, station)
      + verticalAlignmentPenalty(text, station)
      + position.length * 0.04
      + positionIndex * 0.05,
  };
}

/** Draws a subtle vertical leader from an automatically positioned label to its station. */
export function updateStationLabelGuide(label, station) {
  station.labelGuideElement?.remove();
  station.labelGuideElement = null;
  if (!label || !Number.isFinite(station.labelAvoidanceAxisY)) return;
  const bounds = label.labelBackground?.bounds ?? label.bounds;
  const edgeY = bounds.center.y < station.position.y ? bounds.bottom : bounds.top;
  const edgeX = Math.max(bounds.left + 6, Math.min(station.position.x, bounds.right - 6));
  const points = [
    station.position,
    new paper.Point(station.position.x, edgeY),
  ];
  if (Math.abs(edgeX - station.position.x) > 0.5) {
    points.push(new paper.Point(edgeX, edgeY));
  }
  const guide = new paper.Path({
    segments: points,
    strokeColor: "#8c8c94",
    strokeWidth: 0.85 * (station.style.screenSpaceScale ?? 1),
    opacity: 0.8,
  });
  guide.data = { mapElement: "station-label-guide", stationId: station.id };
  guide.insertBelow(label);
  station.labelGuideElement = guide;
}

export function optimizeTextPosition(
  text,
  station,
  paths,
  stationObstacles = [],
  labelObstacles = stationObstacles,
  fallbackTrackWidth = 0,
) {
  if (station.textPositionManual && applyManualTextPosition(
    text,
    station,
    paths,
    fallbackTrackWidth,
  )) {
    let collisions = collisionCounts(text, station, paths, stationObstacles, labelObstacles);
    const direction = manualAnchorDirection(station.textPositionAnchor);
    const minimumDistance =
      labelClearance(station, paths, fallbackTrackWidth)
      + projectedHalfExtent(text, direction);
    let resolvedScale = manualDistanceScale(
      station.textPositionAnchor,
      minimumDistance,
    );
    let attempts = 0;
    while (
      (collisions.path || collisions.labels || collisions.stations)
      && attempts < 10
    ) {
      resolvedScale += Math.max(0.12, 6 / minimumDistance);
      applyManualTextPosition(
        text,
        station,
        paths,
        fallbackTrackWidth,
        resolvedScale,
      );
      collisions = collisionCounts(text, station, paths, stationObstacles, labelObstacles);
      attempts += 1;
    }
    text.data.labelPositioned = true;
    return;
  }

  if (station.textPositionRel) {
    text.position = station.position.add(station.textPositionRel);
    const collisions = collisionCounts(text, station, paths, stationObstacles, labelObstacles);
    if (!collisions.path && !collisions.labels && !collisions.stations) {
      text.data.labelPositioned = true;
      return;
    }
  }

  const positions = calculateTextPositions(text, station, paths, fallbackTrackWidth);
  let best = null;
  positions.forEach((position, index) => {
    const candidate = {
      position,
      ...positionScore(
        text,
        station,
        position,
        index,
        paths,
        stationObstacles,
        labelObstacles,
      ),
    };
    if (!best || candidate.score < best.score) best = candidate;
  });
  station.textPositionManual = false;
  station.textPositionAnchor = null;
  setTextOffset(text, station, best.position);
  text.data.labelPositioned = true;
}

// Clear cache when needed (e.g., on style changes)
export function clearTextPositionCache() {
  textPositionCache.clear();
}

function overlapArea(boundsA, boundsB, padding = 0) {
  const left = Math.max(boundsA.left - padding, boundsB.left - padding);
  const right = Math.min(boundsA.right + padding, boundsB.right + padding);
  const top = Math.max(boundsA.top - padding, boundsB.top - padding);
  const bottom = Math.min(boundsA.bottom + padding, boundsB.bottom + padding);
  return Math.max(0, right - left) * Math.max(0, bottom - top);
}

function outsideArea(bounds, container, padding = 8) {
  if (!container) return 0;
  const safe = new paper.Rectangle(
    container.topLeft.add(new paper.Point(padding, padding)),
    container.bottomRight.subtract(new paper.Point(padding, padding)),
  );
  return Math.max(0, bounds.width * bounds.height - overlapArea(bounds, safe));
}

function pathCollisionCount(bounds, paths) {
  const padded = bounds.expand(3);
  return paths.filter((path) => {
    if (!padded.intersects(path.strokeBounds)) return false;
    const obstacleBounds = padded.expand((path.strokeWidth ?? 0) / 2);
    const nearest = path.getNearestPoint(obstacleBounds.center);
    if (!nearest) return false;
    const nearestOffset = path.getOffsetOf(nearest);
    const searchRadius = Math.hypot(obstacleBounds.width, obstacleBounds.height) / 2;
    const start = Math.max(0, nearestOffset - searchRadius);
    const end = Math.min(path.length, nearestOffset + searchRadius);
    const step = Math.max(2, Math.min(6, obstacleBounds.height / 3));
    for (let offset = start; offset <= end; offset += step) {
      const point = path.getPointAt(offset);
      if (point && obstacleBounds.contains(point)) return true;
    }
    const endPoint = path.getPointAt(end);
    return Boolean(endPoint && obstacleBounds.contains(endPoint));
  }).length;
}

function stationCollisionCount(bounds, station, allStations) {
  return allStations.filter((candidate) =>
    candidate !== station && bounds.expand(2).intersects(stationBounds(candidate))
  ).length;
}

function preferredMinorDirection(station) {
  const direction = station.direction();
  if (direction?.length > 0.01) return direction.normalize();
  return new paper.Point(1, 0);
}

function candidateBounds(text, position) {
  text.position = position;
  return text.bounds.clone();
}

function minorCandidates(entry, paths, allStations, fixedLabelBounds, viewBounds) {
  const { station, text, trackWidth } = entry;
  const normal = preferredMinorDirection(station);
  const tangent = normal.rotate(90);
  const labelHeight = Math.max(10, text.bounds.height);
  const baseClearance =
    labelClearance(station, paths, trackWidth)
    + projectedHalfExtent(text, normal);
  const laneStep = labelHeight + 8;
  const tangentStep = labelHeight + 5;
  const positions = [];

  [1, -1].forEach((side) => {
    [0, 1, 2, 3].forEach((lane) => {
      [0, 1, -1, 2, -2, 3, -3].forEach((shift) => {
        const sideDirection = normal.multiply(side);
        const offset = sideDirection
          .multiply(baseClearance + lane * laneStep)
          .add(tangent.multiply(shift * tangentStep));
        const position = station.position.add(offset);
        const bounds = candidateBounds(text, position);
        const pathConflicts = pathCollisionCount(bounds, paths);
        const stationConflicts = stationCollisionCount(bounds, station, allStations);
        const fixedConflicts = fixedLabelBounds.reduce(
          (area, fixedBounds) => area + overlapArea(bounds, fixedBounds, 3),
          0,
        );
        const preference =
          (side === 1 ? 0 : 260)
          + lane * 34
          + Math.abs(shift) * 18
          + offset.length * 0.06;
        positions.push({
          position,
          offset,
          bounds,
          unary:
            preference
            + pathConflicts * 750000
            + stationConflicts * 800000
            + fixedConflicts * 6000
            + outsideArea(bounds, viewBounds) * 5000,
        });
      });
    });
  });

  const unique = new Map();
  positions.forEach((candidate) => {
    const key = `${candidate.position.x.toFixed(2)},${candidate.position.y.toFixed(2)}`;
    const previous = unique.get(key);
    if (!previous || candidate.unary < previous.unary) unique.set(key, candidate);
  });
  return [...unique.values()].sort((a, b) => a.unary - b.unary);
}

function pairPenalty(candidateA, candidateB) {
  const area = overlapArea(candidateA.bounds, candidateB.bounds, 4);
  return area > 0 ? 500000 + area * 6000 : 0;
}

function seededRandom(seedText) {
  let seed = 2166136261;
  for (let index = 0; index < seedText.length; index += 1) {
    seed ^= seedText.charCodeAt(index);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

function choiceEnergy(labelIndex, candidateIndex, choices, candidatesByLabel) {
  const candidate = candidatesByLabel[labelIndex][candidateIndex];
  let energy = candidate.unary;
  choices.forEach((otherChoice, otherIndex) => {
    if (otherIndex === labelIndex || otherChoice === undefined) return;
    energy += pairPenalty(candidate, candidatesByLabel[otherIndex][otherChoice]);
  });
  return energy;
}

function optimizeChoices(entries, candidatesByLabel) {
  const choices = new Array(entries.length);
  const placementOrder = entries
    .map((entry, index) => ({
      index,
      width: entry.text.bounds.width,
      minimumUnary: candidatesByLabel[index][0]?.unary ?? Infinity,
    }))
    .sort((a, b) =>
      b.minimumUnary - a.minimumUnary
      || b.width - a.width
      || String(entries[a.index].station.id).localeCompare(String(entries[b.index].station.id))
    );

  placementOrder.forEach(({ index }) => {
    let bestChoice = 0;
    let bestEnergy = Infinity;
    candidatesByLabel[index].forEach((candidate, candidateIndex) => {
      const energy = choiceEnergy(index, candidateIndex, choices, candidatesByLabel);
      if (energy < bestEnergy) {
        bestEnergy = energy;
        bestChoice = candidateIndex;
      }
    });
    choices[index] = bestChoice;
  });

  const random = seededRandom(entries.map((entry) => entry.station.id).join("|"));
  const iterations = Math.min(8000, Math.max(1400, entries.length * 360));
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const labelIndex = Math.floor(random() * entries.length);
    const candidates = candidatesByLabel[labelIndex];
    const nextChoice = Math.floor(random() * candidates.length);
    if (nextChoice === choices[labelIndex]) continue;
    const currentEnergy = choiceEnergy(
      labelIndex,
      choices[labelIndex],
      choices,
      candidatesByLabel,
    );
    const nextEnergy = choiceEnergy(
      labelIndex,
      nextChoice,
      choices,
      candidatesByLabel,
    );
    const progress = iteration / iterations;
    const temperature = 12000 * Math.pow(0.0004, progress);
    if (
      nextEnergy <= currentEnergy
      || random() < Math.exp((currentEnergy - nextEnergy) / temperature)
    ) {
      choices[labelIndex] = nextChoice;
    }
  }

  for (let pass = 0; pass < 8; pass += 1) {
    let changed = false;
    placementOrder.forEach(({ index }) => {
      let bestChoice = choices[index];
      let bestEnergy = choiceEnergy(index, bestChoice, choices, candidatesByLabel);
      candidatesByLabel[index].forEach((candidate, candidateIndex) => {
        const energy = choiceEnergy(index, candidateIndex, choices, candidatesByLabel);
        if (energy < bestEnergy) {
          bestEnergy = energy;
          bestChoice = candidateIndex;
        }
      });
      if (bestChoice !== choices[index]) {
        choices[index] = bestChoice;
        changed = true;
      }
    });
    if (!changed) break;
  }
  return choices;
}

export function optimizeMinorLabelPositions(
  entries,
  paths,
  allStations,
  viewBounds = paper.view?.bounds,
) {
  // Deterministic hybrid of cartographic fixed/slider candidates, simulated
  // annealing, and discrete local descent. Manual placements remain obstacles.
  const activeEntries = entries.filter(({ station, text }) => station && text);
  if (!activeEntries.length) return;

  const manualEntries = activeEntries.filter(({ station }) => station.textPositionManual);
  manualEntries.forEach(({ station, text, trackWidth }) => {
    applyManualTextPosition(text, station, paths, trackWidth);
  });
  const fixedLabelBounds = [
    ...allStations
      .filter((station) => station.kind !== "minor" && station.textElement)
      .map((station) => station.textElement.bounds.clone()),
    ...manualEntries.map(({ text }) => text.bounds.clone()),
  ];
  const automaticEntries = activeEntries.filter(({ station }) => !station.textPositionManual);
  if (!automaticEntries.length) return;

  const candidatesByLabel = automaticEntries.map((entry) =>
    minorCandidates(entry, paths, allStations, fixedLabelBounds, viewBounds)
  );
  const choices = optimizeChoices(automaticEntries, candidatesByLabel);
  automaticEntries.forEach((entry, index) => {
    const candidate = candidatesByLabel[index][choices[index]];
    setTextOffset(entry.text, entry.station, candidate.offset);
    entry.station.textPositionManual = false;
    entry.station.textPositionAnchor = null;
  });
}
