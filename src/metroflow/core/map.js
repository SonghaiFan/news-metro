import paper from "paper";
import { Observable } from "@/metroflow/utils/util";
import { createTrack } from "./track";
import { createConnection } from "./connection";
import { setSegmentRoutingContext } from "./segment";
import { optimizeMinorLabelPositions } from "@/metroflow/utils/text";
import { strengthRunForSegment } from "@/metroflow/utils/semantics";

export const DrawSettings = {
  text: true,
  fast: false,
  calcTextPositions: false,
  minorStationText: false,
};

export function createDrawSettings() {
  return { ...DrawSettings };
}

function properRouteSegmentsCross(firstStart, firstEnd, secondStart, secondEnd) {
  const orientation = (a, b, c) =>
    (b.x - a.x) * (c.y - a.y)
    - (b.y - a.y) * (c.x - a.x);
  const firstToSecondStart = orientation(firstStart, firstEnd, secondStart);
  const firstToSecondEnd = orientation(firstStart, firstEnd, secondEnd);
  const secondToFirstStart = orientation(secondStart, secondEnd, firstStart);
  const secondToFirstEnd = orientation(secondStart, secondEnd, firstEnd);
  return firstToSecondStart * firstToSecondEnd < 0
    && secondToFirstStart * secondToFirstEnd < 0;
}

export class Map extends Observable {
  constructor() {
    super();
    this.tracks = [];
    this.connections = [];
    this.semantic = null;
    this.layoutGrid = null;
  }

  addTrack(track) {
    this.tracks.push(track);
    this.notifyAllObservers();
    return track;
  }

  createTrack() {
    const newTrack = createTrack();
    this.tracks.push(newTrack);
    return newTrack;
  }

  createConnection(stationA, stationB) {
    if (!stationA || !stationB || stationA.id === stationB.id) {
      return null;
    }
    const newConnection = createConnection(stationA, stationB);
    if (stationA.nodeId && stationA.nodeId === stationB.nodeId) {
      newConnection.role = "identity-connector";
      newConnection.semanticNodeId = stationA.nodeId;
    }
    this.connections.push(newConnection);
    return newConnection;
  }

  removeStation(id) {
    this.tracks.forEach((track) => track.removeStation(id));
    this.connections
      .filter((connection) =>
        connection.stationA.id === id || connection.stationB.id === id
      )
      .forEach((connection) => connection.remove());
    this.connections = this.connections.filter(
      (connection) =>
        connection.stationA.id !== id && connection.stationB.id !== id
    );
  }

  stations() {
    return this.tracks.reduce((acc, track) => acc.concat(track.stations), []);
  }

  identityStationGroup(station) {
    if (!station) return [];
    const stationById = new globalThis.Map(this.stations().map((candidate) => [
      candidate.id,
      candidate,
    ]));
    const visited = new Set([station.id]);
    const queue = [station.id];
    while (queue.length) {
      const stationId = queue.shift();
      this.connections
        .filter((connection) =>
          connection.role === "identity-connector"
          && (
            connection.stationA.id === stationId
            || connection.stationB.id === stationId
          )
        )
        .forEach((connection) => {
          const otherId = connection.stationA.id === stationId
            ? connection.stationB.id
            : connection.stationA.id;
          if (visited.has(otherId)) return;
          visited.add(otherId);
          queue.push(otherId);
        });
    }
    return [...visited]
      .map((stationId) => stationById.get(stationId))
      .filter(Boolean);
  }

  setStationGroupPosition(station, position) {
    const group = this.identityStationGroup(station);
    const members = group.length ? group : [station];
    const timelineBoundedMembers = members
      .filter((member) =>
        member.kind !== "minor"
        && member.articleRepresentation === "station"
      )
      .map((member) => {
        const values = Array.isArray(member.timelineXRange)
          && member.timelineXRange.length === 2
          && member.timelineXRange.every(Number.isFinite)
          ? member.timelineXRange
          : Number.isFinite(member.timelineX)
            ? [member.timelineX, member.timelineX]
            : null;
        return values
          ? {
            member,
            range: [Math.min(...values), Math.max(...values)],
          }
          : null;
      })
      .filter(Boolean);
    let target = position;
    if (timelineBoundedMembers.length) {
      const intendedDeltaX = position.x - station.position.x;
      const lowerDelta = Math.max(...timelineBoundedMembers.map(({ member, range }) =>
        range[0] - member.position.x
      ));
      const upperDelta = Math.min(...timelineBoundedMembers.map(({ member, range }) =>
        range[1] - member.position.x
      ));
      const deltaX = lowerDelta <= upperDelta
        ? Math.max(lowerDelta, Math.min(upperDelta, intendedDeltaX))
        : 0;
      target = new paper.Point(station.position.x + deltaX, position.y);
    }
    const delta = target.subtract(station.position);
    members.forEach((member) => {
      member.setPosition(member.position.add(delta));
    });
  }

  syncIdentityConnectorLengths() {
    const identityConnections = this.connections.filter(
      (connection) => connection.role === "identity-connector",
    );
    const visitedStations = new Set();

    this.stations().forEach((root) => {
      if (visitedStations.has(root.id)) return;
      const adjacent = identityConnections.filter((connection) =>
        connection.stationA.id === root.id || connection.stationB.id === root.id
      );
      if (!adjacent.length) return;

      visitedStations.add(root.id);
      const queue = [root];
      while (queue.length) {
        const current = queue.shift();
        identityConnections
          .filter((connection) =>
            connection.stationA.id === current.id
            || connection.stationB.id === current.id
          )
          .forEach((connection) => {
            const other = connection.stationA.id === current.id
              ? connection.stationB
              : connection.stationA;
            if (visitedStations.has(other.id)) return;

            const preferredLength = connection.preferredIdentityLength();
            const difference = other.position.subtract(current.position);
            const direction = difference.length > 0.001
              ? difference.normalize()
              : new paper.Point(0, 1);
            const hasPreciseSemanticY = Number.isFinite(current.lockedPositionY)
              || Number.isFinite(other.lockedPositionY);
            if (
              !hasPreciseSemanticY
              && Number.isFinite(preferredLength)
              && Math.abs(difference.length - preferredLength) > 0.001
            ) {
              other.setPosition(
                current.position.add(direction.multiply(preferredLength)),
              );
            }
            connection.fixedLength = hasPreciseSemanticY
              ? difference.length
              : preferredLength;
            visitedStations.add(other.id);
            queue.push(other);
          });
      }
    });
  }

  incidentRouteNeighbors(station, excludedStationIds = new Set()) {
    return this.segments().flatMap((segment) => {
      let neighbor = null;
      if (segment.stationA.id === station.id) {
        neighbor = segment.stationB;
      } else if (segment.stationB.id === station.id) {
        neighbor = segment.stationA;
      }
      if (!neighbor || excludedStationIds.has(neighbor.id)) return [];
      return [{ station: neighbor }];
    });
  }

  identityOrderCrossings(group, positionByStationId) {
    const excludedStationIds = new Set(group.map((station) => station.id));
    const incident = new globalThis.Map(group.map((station) => [
      station.id,
      this.incidentRouteNeighbors(station, excludedStationIds),
    ]));
    let crossings = 0;

    for (let firstIndex = 0; firstIndex < group.length; firstIndex += 1) {
      for (
        let secondIndex = firstIndex + 1;
        secondIndex < group.length;
        secondIndex += 1
      ) {
        const first = group[firstIndex];
        const second = group[secondIndex];
        const firstPosition = positionByStationId.get(first.id);
        const secondPosition = positionByStationId.get(second.id);

        incident.get(first.id).forEach((firstIncident) => {
          incident.get(second.id).forEach((secondIncident) => {
            if (firstIncident.station.id === secondIncident.station.id) return;

            // Compare the actual port-to-neighbor chords, not only the
            // neighbors' vertical order. A nearly vertical branch can act as
            // a barrier immediately beside the connector stack: two neighbors
            // may have the same Y order and still cross because their X
            // distances differ sharply.
            if (properRouteSegmentsCross(
              firstPosition,
              firstIncident.station.position,
              secondPosition,
              secondIncident.station.position,
            )) {
              crossings += 1;
            }
          });
        });
      }
    }
    return crossings;
  }

  optimizeIdentityStationOrder() {
    const visited = new Set();

    this.stations().forEach((station) => {
      if (visited.has(station.id) || station.kind === "minor") return;
      const group = this.identityStationGroup(station);
      group.forEach((member) => visited.add(member.id));
      if (group.length < 2) return;
      if (group.some((member) => Number.isFinite(member.lockedPositionY))) {
        return;
      }

      const groupIds = new Set(group.map((member) => member.id));
      const groupConnections = this.connections
        .filter((connection) =>
          connection.role === "identity-connector"
          && groupIds.has(connection.stationA.id)
          && groupIds.has(connection.stationB.id)
        )
        .sort((first, second) => String(first.id).localeCompare(String(second.id)));
      if (groupConnections.length !== group.length - 1) return;

      const slots = [...group].sort((first, second) =>
        first.position.y - second.position.y
        || String(first.id).localeCompare(String(second.id))
      );
      const positionsForOrder = (order) => new globalThis.Map(
        order.map((member, index) => [
          member.id,
          new paper.Point(member.position.x, slots[index].position.y),
        ]),
      );
      const orderSignature = (order) =>
        order.map((member) => member.id).join("|");

      // Pair-swap hill climbing keeps this local and deterministic while also
      // allowing a route port to move past more than one connector instance
      // when that removes a crossing.
      let bestOrder = [...slots];
      let bestCrossings = this.identityOrderCrossings(
        group,
        positionsForOrder(bestOrder),
      );
      while (bestOrder.length > 1) {
        const candidates = [];
        for (let first = 0; first < bestOrder.length - 1; first += 1) {
          for (let second = first + 1; second < bestOrder.length; second += 1) {
            const candidateOrder = [...bestOrder];
            [
              candidateOrder[first],
              candidateOrder[second],
            ] = [
              candidateOrder[second],
              candidateOrder[first],
            ];
            candidates.push({
              order: candidateOrder,
              crossings: this.identityOrderCrossings(
                group,
                positionsForOrder(candidateOrder),
              ),
            });
          }
        }
        candidates.sort((first, second) =>
          first.crossings - second.crossings
          || orderSignature(first.order).localeCompare(
            orderSignature(second.order),
          )
        );
        if (!candidates.length || candidates[0].crossings >= bestCrossings) {
          break;
        }
        bestOrder = candidates[0].order;
        bestCrossings = candidates[0].crossings;
      }

      if (orderSignature(bestOrder) === orderSignature(slots)) return;
      const targetPositions = positionsForOrder(bestOrder);
      bestOrder.forEach((member) => {
        member.setPosition(targetPositions.get(member.id));
      });

      // Connections express semantic identity, so after reordering route ports
      // they can be rewired as the same short adjacent chain.
      groupConnections.forEach((connection, index) => {
        connection.stationA = bestOrder[index];
        connection.stationB = bestOrder[index + 1];
        connection.fixedLength = connection.preferredIdentityLength();
      });
    });
  }

  segments() {
    return this.tracks.reduce((acc, track) => acc.concat(track.segments), []);
  }

  draw(drawSettings) {
    paper.project.clear();
    this.syncIdentityConnectorLengths();
    this.optimizeIdentityStationOrder();
    this.rebalanceTimelineMinorStations();
    setSegmentRoutingContext({
      stations: [...new globalThis.Map(
        this.stations().map((station) => [station.id, station]),
      ).values()],
      connections: this.connections,
    });

    // Clear any existing text items first
    paper.project.activeLayer.children.forEach((child) => {
      if (child instanceof paper.PointText) {
        child.remove();
      }
    });

    this.tracks.forEach((track) => track.draw(drawSettings));
    if (!drawSettings.fast) {
      this.rerouteSegments(drawSettings);
    }
    this.connections.forEach((connection) => connection.draw());

    if (drawSettings.text) {
      const paths = !drawSettings.fast ? this.allPaths() : [];
      this.drawStationNames(paths, drawSettings);
    }
    this.enforceVisualLayerOrder();
  }

  enforceVisualLayerOrder() {
    const bringForward = (item) => item?.bringToFront?.();

    // Evidence ticks sit beneath their route, so the route remains a
    // continuous timeline. Major stations remain readable above routes.
    this.tracks.forEach((track) => {
      track.stationsMinor.forEach((station) => bringForward(station.path));
    });
    this.tracks.forEach((track) => {
      track.segments.forEach((segment) => bringForward(segment.path));
    });
    this.connections.forEach((connection) => {
      connection.bringBorderToFront();
    });
    this.tracks.forEach((track) => {
      track.stationsMajor.forEach((station) => bringForward(station.path));
    });
    this.connections.forEach((connection) => {
      connection.bringCoverToFront();
    });

    // Labels stay readable above both connector layers.
    this.tracks.forEach((track) => {
      track.segments.forEach((segment) => bringForward(segment.labelElement));
      track.stations.forEach((station) => bringForward(station.textElement));
    });
    // A resolution parent keeps its article count readable above transfer masks.
    this.tracks.forEach((track) => {
      track.stations.forEach((station) => bringForward(station.badgeElement));
    });
  }

  rerouteSegments(drawSettings) {
    const entries = this.tracks.flatMap((track) =>
      track.segments.map((segment) => ({ track, segment }))
    );
    entries.reverse().forEach(({ track, segment }) => {
      const previous = track.segmentToStation(segment.stationA);
      segment.draw(previous, { ...drawSettings, fast: true });
    });

    // The second routing pass can move timeline-anchored minor stations.
    // Redraw their ticks once so the visible marker follows the selected path.
    this.tracks.forEach((track) => {
      track.stationsMinor.forEach((station) => {
        station.draw(track.findSegmentForStation(station));
      });
      track.stationsMajor.forEach((station) => station.draw());
    });
  }

  clear() {
    this.connections.forEach((connection) => connection.remove());
    this.tracks = [];
    this.connections = [];
  }

  rebalanceTimelineMinorStations() {
    const minorEntries = this.tracks.flatMap((track) =>
      track.stationsMinor.map((station) => ({
        station,
        track,
        segment: track.segments.find((segment) =>
          segment.stationsAuto.includes(station)
        ),
      }))
    );
    const spanDistance = (segment, timelineX) => {
      const left = Math.min(segment.stationA.position.x, segment.stationB.position.x);
      const right = Math.max(segment.stationA.position.x, segment.stationB.position.x);
      if (timelineX < left) return left - timelineX;
      if (timelineX > right) return timelineX - right;
      return 0;
    };
    const removeItem = (items, item) => {
      const index = items.indexOf(item);
      if (index >= 0) items.splice(index, 1);
    };

    minorEntries.forEach(({ station, track: currentTrack, segment: currentSegment }) => {
      if (
        !currentSegment
        || !Number.isFinite(station.timelineX)
      ) return;
      const candidates = strengthRunForSegment(currentTrack, currentSegment)
        // Semantic ownership remains on parentMajorId. Visual placement may
        // cross a station only while route color and relationship strength stay
        // the same.
        .map((segment) => ({
          track: currentTrack,
          segment,
          distance: spanDistance(segment, station.timelineX),
          currentTrack: true,
          currentSegment: segment === currentSegment,
        }))
        .sort((a, b) =>
          a.distance - b.distance
          || Number(b.currentSegment) - Number(a.currentSegment)
          || Number(b.currentTrack) - Number(a.currentTrack)
          || String(a.segment.semanticLinkId ?? a.segment.id)
            .localeCompare(String(b.segment.semanticLinkId ?? b.segment.id))
        );
      const target = candidates[0];
      const currentDistance = spanDistance(currentSegment, station.timelineX);
      if (
        !target
        || target.segment === currentSegment
        || target.distance >= currentDistance - 0.01
      ) return;

      removeItem(currentSegment.stationsAuto, station);
      removeItem(currentSegment.stations, station);
      removeItem(currentTrack.stationsMinor, station);
      removeItem(currentTrack.stations, station);

      target.segment.stationsAuto.push(station);
      target.segment.stations.push(station);
      if (!target.track.stationsMinor.includes(station)) {
        target.track.stationsMinor.push(station);
      }
      if (!target.track.stations.includes(station)) {
        target.track.stations.push(station);
      }
      station.stationA = target.segment.stationA;
      station.stationB = target.segment.stationB;
      station.style = target.track.stationMinorStyle;
    });
  }

  drawStationNames(paths, drawSettings) {
    const allStations = [];
    const labelStations = [];
    const seen = new Set();
    this.tracks.forEach((track) => {
      track.stations.forEach((station) => {
        if (!seen.has(station.id)) {
          seen.add(station.id);
          allStations.push(station);
        }
        if (station.kind === "major") labelStations.push(station);
      });
    });
    this.tracks.forEach((track) => track.createStationNames(drawSettings, paths));
    this.tracks.forEach((track) => track.positionStationNames(
      paths,
      drawSettings,
      allStations,
      labelStations,
    ));
    if (drawSettings.minorStationText && !drawSettings.fast) {
      optimizeMinorLabelPositions(
        this.tracks.flatMap((track) =>
          track.stationsMinor.map((station) => ({
            station,
            text: station.textElement,
            trackWidth: track.segmentStyle.strokeWidth,
          }))
        ),
        paths,
        allStations,
        new paper.Rectangle(
          paper.view.viewToProject(new paper.Point(18, 72)),
          paper.view.viewToProject(
            new paper.Point(
              paper.view.viewSize.width - 18,
              paper.view.viewSize.height - 100,
            ),
          ),
        ),
      );
    }
  }

  allPaths() {
    const trackPaths = this.tracks.reduce(
      (acc, track) => acc.concat(track.allPaths()),
      []
    );
    const connectionPaths = this.connections.reduce(
      (acc, connection) => acc.concat(connection.allPaths()),
      []
    );
    return [...trackPaths, ...connectionPaths];
  }

  findStation(id) {
    for (const track of this.tracks) {
      const station = track.findStation(id);
      if (station) return station;
    }
    return null;
  }

  findStationsByNodeId(nodeId) {
    return [...new globalThis.Map(
      this.stations()
        .filter((station) =>
          station.kind !== "minor"
          && (station.nodeId ?? station.id) === nodeId
        )
        .map((station) => [station.id, station]),
    ).values()];
  }

  findStationByNodeId(nodeId) {
    return this.findStationsByNodeId(nodeId)[0] ?? null;
  }

  findStationByPathId(id) {
    for (const track of this.tracks) {
      const station = track.findStationByPathId(id);
      if (station) return { station, track };
    }
    return { station: null, track: null };
  }

  findSegment(id) {
    for (const track of this.tracks) {
      const segment = track.findSegment(id);
      if (segment) return { segment, track };
    }
    return { segment: null, track: null };
  }

  findSegmentByPathId(id) {
    for (const track of this.tracks) {
      const segment = track.findSegmentByPathId(id);
      if (segment) return { segment, track };
    }
    return { segment: null, track: null };
  }

  findConnectionByPathId(id) {
    return this.connections.find((connection) =>
      connection.allPaths().some((path) => path.id === id)
    ) ?? null;
  }

  findTrack(id) {
    return this.tracks.find((track) => track.id === id) || null;
  }

  notifyAllStationsAndSegments() {
    this.stations().forEach((station) => station.notifyAllObservers());
    this.segments().forEach((segment) => segment.notifyAllObservers());
  }
}

export function createMap() {
  return new Map();
}
