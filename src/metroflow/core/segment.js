import paper from "paper";
import { v4 as uuidv4 } from "uuid";
import { Observable, DisplaySettings } from "@/metroflow/utils/util";
import { countRouteClearanceViolations } from "@/lib/map/routeClearance.js";

const ROUTING_COST = {
  bend: 18,
  crossing: 500,
  connectorCrossing: 700,
  connectorClearance: 220,
  stationClearance: 650,
  overlap: 140,
  orthogonalDetour: 28,
  tangentDegree: 0.35,
  length: 0.04,
};

let routingContext = {
  stations: [],
  connections: [],
};

export function setSegmentRoutingContext(context = {}) {
  routingContext = {
    stations: Array.isArray(context.stations) ? context.stations : [],
    connections: Array.isArray(context.connections) ? context.connections : [],
  };
}

export function readSegmentRoutingContext() {
  return routingContext;
}

function relationshipOpacity(weight) {
  if (!Number.isFinite(weight)) return 1;
  // Pipeline edge_weight is cosine distance: 0 is strongest and 1 weakest.
  // Preserve the original viewer's `1 - edge_weight + 0.1` visual encoding.
  return Math.max(0.1, Math.min(1, 1.1 - weight));
}

export function edgeLabelOffsetVector(tangent, distance) {
  let normal = tangent.rotate(90).normalize(distance);
  if (
    normal.y < -0.01
    || (Math.abs(normal.y) <= 0.01 && normal.x < 0)
  ) {
    normal = normal.multiply(-1);
  }
  return normal;
}

function appendDistinct(points, point) {
  if (!points.length || points.at(-1).getDistance(point) > 0.01) points.push(point);
}

function metroRouteCandidates(begin, end) {
  const vector = end.subtract(begin);
  const absX = Math.abs(vector.x);
  const absY = Math.abs(vector.y);
  const signX = Math.sign(vector.x);
  const signY = Math.sign(vector.y);
  const candidates = [];

  const add = (kind, ...rawPoints) => {
    const points = [];
    rawPoints.forEach((point) => appendDistinct(points, point));
    const signature = points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join("|");
    if (!candidates.some((candidate) => candidate.signature === signature)) candidates.push({ kind, points, signature });
  };

  if (absX < 0.01 || absY < 0.01 || Math.abs(absX - absY) < 0.01) {
    add("direct", begin, end);
    if (vector.length > Segment.minStraight) {
      const perpendicular = vector.normalize().rotate(90);
      const detourDistances = [
        Math.max(Segment.minStraight, Math.min(64, vector.length * 0.2)),
        Math.max(Segment.minStraight * 1.5, Math.min(96, vector.length * 0.35)),
      ];
      detourDistances.forEach((distance) => {
        [-1, 1].forEach((direction) => {
          const offset = perpendicular.multiply(distance * direction);
          add(
            "metro-detour",
            begin,
            begin.add(offset),
            end.add(offset),
            end,
          );
        });
      });
    }
    return candidates;
  }

  if (absX > absY) {
    const remaining = absX - absY;
    [0, 0.5, 1].forEach((fraction) => {
      const before = remaining * fraction;
      add(
        "metro",
        begin,
        begin.add(new paper.Point(signX * before, 0)),
        begin.add(new paper.Point(signX * (before + absY), signY * absY)),
        end,
      );
    });
  } else {
    const remaining = absY - absX;
    [0, 0.5, 1].forEach((fraction) => {
      const before = remaining * fraction;
      add(
        "metro",
        begin,
        begin.add(new paper.Point(0, signY * before)),
        begin.add(new paper.Point(signX * absX, signY * (before + absX))),
        end,
      );
    });
  }

  add("orthogonal", begin, new paper.Point(end.x, begin.y), end);
  add("orthogonal", begin, new paper.Point(begin.x, end.y), end);
  return candidates;
}

function metroRouteCandidatesThrough(begin, waypoint, end) {
  const candidates = [];
  const signatures = new Set();
  const firstLegs = metroRouteCandidates(begin, waypoint);
  const secondLegs = metroRouteCandidates(waypoint, end);

  firstLegs.forEach((first) => {
    secondLegs.forEach((second) => {
      const points = [];
      [...first.points, ...second.points].forEach((point) => appendDistinct(points, point));
      const signature = points
        .map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`)
        .join("|");
      if (signatures.has(signature)) return;
      signatures.add(signature);
      candidates.push({
        kind: `manual-control:${first.kind}+${second.kind}`,
        points,
        signature,
      });
    });
  });

  return candidates;
}

function addRoundedRoute(path, points, radius) {
  path.add(points[0]);
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1];
    const corner = points[index];
    const next = points[index + 1];
    const incoming = previous.subtract(corner);
    const outgoing = next.subtract(corner);
    const cornerRadius = Math.min(radius, incoming.length * 0.3, outgoing.length * 0.3);
    if (cornerRadius <= 0.01) {
      path.add(corner);
      continue;
    }
    const before = corner.add(incoming.normalize(cornerRadius));
    const after = corner.add(outgoing.normalize(cornerRadius));
    path.add(before);
    path.quadraticCurveTo(corner, after);
  }
  path.add(points.at(-1));
}

function angleDifference(first, second) {
  const difference = Math.abs(first.angle - second.angle) % 360;
  return Math.min(difference, 360 - difference);
}

function pathSharesStation(path, stationId) {
  return path.data?.stationIds?.includes(stationId);
}

function isAllowedEndpointIntersection(path, point, segment) {
  const beginClearance = Math.max(
    Segment.arcRadius,
    segment.stationA.style?.stationRadius ?? 0,
  );
  const endClearance = Math.max(
    Segment.arcRadius,
    segment.stationB.style?.stationRadius ?? 0,
  );
  return (
    pathSharesStation(path, segment.stationA.id)
    && point.getDistance(segment.begin()) <= beginClearance
  ) || (
    pathSharesStation(path, segment.stationB.id)
    && point.getDistance(segment.end()) <= endClearance
  );
}

export class Segment extends Observable {
  static arcRadius = 8.0;
  static minStraight = 4.0 * this.arcRadius;

  constructor(stationA, stationB, style) {
    super();
    this.stationA = stationA;
    this.stationB = stationB;
    this.stations = [stationA, stationB];
    this.stationsAuto = [];
    this.stationsUser = [stationA, stationB];
    this.style = style;
    this.id = uuidv4();
    this.path = null;
    this.labelElement = null;
    this.controlPoint = null;
    this.isSelected = false;
    this.role = "manual";
    this.semanticLinkId = null;
    this.edgeType = null;
    this.weight = null;
    this.label = null;
  }

  addStation(station) {
    this.stationsAuto.push(station);
    this.stations.push(station);
    this.notifyAllObservers();
  }

  addStationAuto(station) {
    this.stationsAuto.push(station);
    this.stations.push(station);
  }

  addStationUser(station) {
    this.stationsUser.push(station);
    this.stations.push(station);
  }

  begin() {
    return this.stationA.position;
  }

  end() {
    return this.stationB.position;
  }

  direction() {
    return this.end().subtract(this.begin());
  }

  center() {
    return this.begin().add(this.direction().divide(2));
  }

  length() {
    return this.path.length;
  }

  getOffsetOf(position) {
    console.assert(position.x != null);
    console.assert(this.path != null, this);
    const nearestPoint = this.path.getNearestPoint(position);
    return this.path.getOffsetOf(nearestPoint);
  }

  toggleSelect() {
    this.isSelected ? this.deselect() : this.select();
  }

  select() {
    this.isSelected = true;
  }

  deselect() {
    this.isSelected = false;
  }

  removeStation(id) {
    const station = this.findStation(id);
    if (!station) return;

    const removeFromArray = (array, item) => {
      const index = array.indexOf(item);
      if (index > -1) {
        array.splice(index, 1);
      }
    };

    removeFromArray(this.stations, station);
    removeFromArray(this.stationsAuto, station);
    removeFromArray(this.stationsUser, station);
  }

  getAllOnSegmentStations() {
    const stations = [...this.stationsAuto, ...this.stationsUser];
    return stations.filter(
      (station) => station !== this.stationA && station !== this.stationB
    );
  }

  removeAllOnSegmentStations() {
    const stationsToRemove = this.getAllOnSegmentStations();

    stationsToRemove.forEach((station) => {
      const autoIndex = this.stationsAuto.indexOf(station);
      if (autoIndex > -1) this.stationsAuto.splice(autoIndex, 1);

      const userIndex = this.stationsUser.indexOf(station);
      if (userIndex > -1) this.stationsUser.splice(userIndex, 1);

      const stationIndex = this.stations.indexOf(station);
      if (stationIndex > -1) this.stations.splice(stationIndex, 1);
    });

    return stationsToRemove;
  }

  createNewPath() {
    return new paper.Path({
      strokeColor: this.isSelected
        ? this.style.selectionColor
        : this.style.strokeColor,
      strokeWidth: this.style.strokeWidth,
      strokeCap: "round",
      strokeJoin: "round",
      opacity: this.isSelected ? 1 : relationshipOpacity(this.weight),
      fullySelected: DisplaySettings.isDebug,
    });
  }

  getNearestStation(position, direction) {
    console.assert(position.x != null);
    const offsetPosition = this.getOffsetOf(position);

    return this.stationsUser.reduce(
      (nearest, station) => {
        const offset = this.getOffsetOf(station.position);
        const difference = (offset - offsetPosition) * direction;

        if (difference > 0 && difference < nearest.differenceMin) {
          return {
            station,
            offset,
            differenceMin: difference,
          };
        }
        return nearest;
      },
      {
        station: null,
        offset: null,
        differenceMin: Infinity,
      }
    );
  }

  getNextStation(position) {
    const stationInfo = this.getNearestStation(position, 1);
    return {
      station: stationInfo.station || this.stationB,
      offset: stationInfo.offset,
    };
  }

  getPreviousStation(position) {
    const stationInfo = this.getNearestStation(position, -1);
    return {
      station: stationInfo.station || this.stationA,
      offset: stationInfo.offset,
    };
  }

  getStationsBetween(stationA, stationB) {
    const offsetA = this.getOffsetOf(stationA.position);
    const offsetB = this.getOffsetOf(stationB.position);

    return this.stationsAuto.filter((station) => {
      const offset = this.getOffsetOf(station.position);
      return offset >= offsetA && offset <= offsetB;
    });
  }

  findStation(id) {
    return this.stations.find((station) => station.id === id);
  }

  createPath(previous) {
    if (this.path) {
      this.path.remove();
    }

    const existingPaths = paper.project.activeLayer.children.filter(
      (item) => item instanceof paper.Path && item.data?.mapElement === "segment"
    );
    const connectorObstacles = routingContext.connections
      .filter((connection) =>
        connection?.role === "identity-connector"
        && connection.stationA?.position
        && connection.stationB?.position
      )
      .map((connection) => {
        const path = new paper.Path.Line(
          connection.stationA.position,
          connection.stationB.position,
        );
        path.visible = false;
        path.data = {
          mapElement: "routing-connector",
          connectionId: connection.id,
          stationIds: [connection.stationA.id, connection.stationB.id],
        };
        return {
          connection,
          path,
          clearance: Math.max(
            connection.stationA.style?.stationRadius ?? 0,
            connection.stationB.style?.stationRadius ?? 0,
          ) + this.style.strokeWidth / 2 + 4,
        };
      });
    const previousTangent = previous?.path?.getTangentAt(previous.path.length);
    const routeCandidates = this.controlPoint
      ? metroRouteCandidatesThrough(this.begin(), this.controlPoint, this.end())
      : metroRouteCandidates(this.begin(), this.end());
    const candidates = routeCandidates.map((candidate) => {
      const path = this.createNewPath();
      addRoundedRoute(path, candidate.points, Segment.arcRadius);
      path.visible = false;

      let crossings = 0;
      let connectorCrossings = 0;
      let connectorClearanceViolations = 0;
      let stationClearanceViolations = 0;
      let overlaps = 0;
      existingPaths.forEach((existingPath) => {
        crossings += path.getIntersections(existingPath).filter(({ point }) =>
          !isAllowedEndpointIntersection(existingPath, point, this)
        ).length;
        const clearance = Math.max(
          this.style.strokeWidth * 1.25,
          Segment.arcRadius * 0.75,
        );
        overlaps += countRouteClearanceViolations(
          path,
          existingPath,
          clearance,
          (point) => isAllowedEndpointIntersection(existingPath, point, this),
        );
      });

      connectorObstacles.forEach(({ connection, path: connectorPath, clearance }) => {
        const sharesEndpoint = [
          connection.stationA.id,
          connection.stationB.id,
        ].some((stationId) =>
          stationId === this.stationA.id || stationId === this.stationB.id
        );
        connectorCrossings += path.getIntersections(connectorPath).filter(
          ({ point }) => !isAllowedEndpointIntersection(connectorPath, point, this),
        ).length;
        if (!sharesEndpoint) {
          const samples = 5;
          for (let index = 1; index < samples; index += 1) {
            const point = connectorPath.getPointAt(
              connectorPath.length * index / samples,
            );
            if (
              point
              && path.getNearestPoint(point).getDistance(point) < clearance
            ) {
              connectorClearanceViolations += 1;
              break;
            }
          }
        }
      });

      routingContext.stations.forEach((station) => {
        if (
          !station?.position
          || station.kind === "minor"
          || station.id === this.stationA.id
          || station.id === this.stationB.id
        ) return;
        const clearance =
          (station.style?.stationRadius ?? Segment.arcRadius)
          + this.style.strokeWidth / 2
          + 4;
        const nearestPoint = path.getNearestPoint(station.position);
        if (
          nearestPoint
          && nearestPoint.getDistance(station.position) < clearance
        ) {
          stationClearanceViolations += 1;
        }
      });

      // A vertically constrained interchange can briefly collapse a segment
      // while the station group is being dragged. Treat that zero-length
      // geometry as having no tangent instead of dereferencing a missing
      // second point during an intermediate animation frame.
      const firstDirection = candidate.points.length > 1
        ? candidate.points[1].subtract(candidate.points[0])
        : null;
      const tangentPenalty = previousTangent && firstDirection?.length > 0.01
        ? angleDifference(previousTangent, firstDirection)
        : 0;
      const cost =
        path.length * ROUTING_COST.length
        + Math.max(0, candidate.points.length - 2) * ROUTING_COST.bend
        + crossings * ROUTING_COST.crossing
        + connectorCrossings * ROUTING_COST.connectorCrossing
        + connectorClearanceViolations * ROUTING_COST.connectorClearance
        + stationClearanceViolations * ROUTING_COST.stationClearance
        + overlaps * ROUTING_COST.overlap
        + (candidate.kind === "orthogonal" ? ROUTING_COST.orthogonalDetour : 0)
        + tangentPenalty * ROUTING_COST.tangentDegree;
      return {
        ...candidate,
        path,
        cost,
        diagnostics: {
          crossings,
          connectorCrossings,
          connectorClearanceViolations,
          stationClearanceViolations,
          overlaps,
          bends: Math.max(0, candidate.points.length - 2),
        },
      };
    });

    candidates.sort((a, b) => a.cost - b.cost || a.signature.localeCompare(b.signature));
    this.path = candidates[0].path;
    candidates.slice(1).forEach((candidate) => candidate.path.remove());
    connectorObstacles.forEach(({ path }) => path.remove());
    this.path.visible = true;
    this.routingCost = candidates[0].cost;
    this.routingDiagnostics = candidates[0].diagnostics;
    this.path.data = {
      mapElement: "segment",
      segmentId: this.id,
      stationIds: [this.stationA.id, this.stationB.id],
      routeKind: candidates[0].kind,
      controlPoint: this.controlPoint
        ? { x: this.controlPoint.x, y: this.controlPoint.y }
        : null,
      routingCost: this.routingCost,
      routingDiagnostics: this.routingDiagnostics,
    };

    if (DisplaySettings.isDebug) {
      this.drawDebugPoints(...candidates[0].points.slice(1, -1));
    }

    this.path.sendToBack();
  }

  drawEdgeLabel(drawSettings = {}) {
    this.labelElement?.remove();
    this.labelElement = null;
    if (drawSettings.edgeLabels === false || !this.path?.length) return;

    const keywords = (Array.isArray(this.label) ? this.label : [this.label])
      .map((keyword) => String(keyword ?? "").trim())
      .filter(Boolean);
    if (!keywords.length) return;

    const offset = this.path.length / 2;
    const midpoint = this.path.getPointAt(offset);
    const tangent = this.path.getTangentAt(offset);
    if (!midpoint || !tangent) return;

    const shift = Math.max(12, (this.style.strokeWidth ?? 0) / 2 + 7);
    // Keep labels on the lower screen side of a route regardless of whether
    // the underlying path was authored from left-to-right or right-to-left.
    const labelPoint = midpoint.add(edgeLabelOffsetVector(tangent, shift));
    let angle = tangent.angle;
    if (angle > 90) angle -= 180;
    if (angle < -90) angle += 180;

    const label = new paper.PointText({
      point: labelPoint,
      content: keywords[0],
      justification: "center",
      fontFamily: "Arial, sans-serif",
      fontSize: 12,
      fillColor: "#111111",
    });
    label.position = labelPoint;
    label.rotate(angle, labelPoint);
    label.data = {
      mapElement: "edge-label",
      segmentId: this.id,
      semanticLinkId: this.semanticLinkId,
      keywords,
    };
    this.labelElement = label;
  }

  drawDebugPoints(...corners) {
    const debugPointRadius = 4;
    const debugStyle = {
      strokeWidth: 1,
      strokeColor: "green",
      fillColor: "green",
    };

    const center = this.center();
    new paper.Path.Circle({
      center,
      radius: debugPointRadius,
      ...debugStyle,
    });

    corners.forEach((corner) => {
      new paper.Path.Circle({
        center: corner,
        radius: debugPointRadius,
        ...debugStyle,
      });
    });
  }

  draw(previous, drawSettings = {}) {
    const notifyObservers = !drawSettings.fast;
    this.stationA.updatePosition(this, notifyObservers);
    this.stationB.updatePosition(this, notifyObservers);
    this.createPath(previous);
    this.drawEdgeLabel(drawSettings);

    // Update positions of intermediate stations
    this.stationsAuto.forEach((station) => {
      station.updatePosition(this, notifyObservers);
    });
  }
}

// Factory function
export function createSegment(stationA, stationB, style) {
  const segment = new Segment(stationA, stationB, style);
  Object.assign(segment, new Observable());
  return segment;
}
