import paper from "paper";
import { v4 as uuidv4 } from "uuid";
import { Observable } from "@/metroflow/utils/util";
import { Styles } from "@/metroflow/utils/styles";

function pointOnPathAtTimelineX(path, timelineX, referenceY) {
  const guide = new paper.Path.Line(
    new paper.Point(timelineX, path.bounds.top - 100),
    new paper.Point(timelineX, path.bounds.bottom + 100),
  );
  guide.visible = false;
  const intersections = path.getIntersections(guide);
  guide.remove();

  if (intersections.length) {
    const location = [...intersections].sort((a, b) =>
      Math.abs(a.point.y - referenceY) - Math.abs(b.point.y - referenceY)
    )[0];
    return {
      point: new paper.Point(timelineX, location.point.y),
      offset: location.offset,
    };
  }

  let best = { point: path.firstSegment.point, offset: 0, distance: Infinity };
  const samples = 80;
  for (let index = 0; index <= samples; index += 1) {
    const offset = path.length * index / samples;
    const point = path.getPointAt(offset);
    if (!point) continue;
    const distance = Math.abs(point.x - timelineX);
    if (distance < best.distance) best = { point, offset, distance };
  }
  return {
    point: new paper.Point(timelineX, best.point.y),
    offset: best.offset,
  };
}

export class Station extends Observable {
  constructor(position, style) {
    super();
    this.position = position;
    this.offsetFactor = null;
    this.style = style || Styles.createStationStyle();
    this.id = uuidv4().substring(0, 8);
    this.path = null;
    this.isSelected = false;
    this.name = "station";
    this.textPositionRel = null;
    this.textPositionManual = false;
    this.textPositionAnchor = null;
    this.textElement = null;
    this.labelGuideElement = null;
    this.badgeElement = null;
    this.badgeCount = null;
    this.doSnap = true;
    this.kind = "major";
    this.nodeId = null;
    this.articleId = null;
    this.articleIds = [];
    this.readerArticleIds = [];
    this.representativeArticleId = null;
    this.compoundId = null;
    this.parentMajorId = null;
    this.timestamp = null;
    this.annotationDate = null;
    this.annotationPublisher = null;
    this.annotationTitle = null;
    this.annotationAdditionalArticleCount = 0;
    this.timeRange = null;
    this.semanticOffsetFactor = null;
    this.semanticY = null;
    this.labelAvoidanceAxisY = null;
    this.lockedPositionY = null;
    this.timelineX = null;
    this.timelineXRange = null;
    this.labelVisible = true;
    this.labelMinimumDistance = 0;
    this.coverImageUrl = null;
    this.instanceRole = "station";
    this.articleRepresentation = null;
    this.interactive = true;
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

  setPosition(position, segment) {
    const constrained = position.clone?.()
      ?? new paper.Point(position.x, position.y);
    if (Number.isFinite(this.lockedPositionY)) {
      constrained.y = this.lockedPositionY;
    }
    this.doSetPosition(constrained, segment);
    if (!this.textPositionManual) {
      this.textPositionRel = null;
    }
    this.notifyAllObservers();
  }

  draw() {
    if (this.path) {
      this.path.remove();
    }
    if (this.badgeElement) {
      this.badgeElement.remove();
      this.badgeElement = null;
    }

    this.path = new paper.Path.Circle({
      center: this.position,
      radius: this.style.stationRadius,
      strokeColor: this.isSelected
        ? this.style.selectionColor
        : this.style.strokeColor,
      strokeWidth: this.isSelected
        ? this.style.strokeWidth + 1.5 * (this.style.screenSpaceScale ?? 1)
        : this.style.strokeWidth,
      fillColor: this.style.fillColor,
      opacity: this.style.opacity ?? 1,
    });

    this.path.bringToFront();
    if (Number.isFinite(this.badgeCount) && this.badgeCount > 1) {
      const screenSpaceScale = this.style.screenSpaceScale ?? 1;
      this.badgeElement = new paper.PointText({
        point: this.position.add(new paper.Point(0, 3 * screenSpaceScale)),
        content: String(this.badgeCount),
        justification: "center",
        fillColor: this.style.strokeColor,
        fontFamily: "Arial, sans-serif",
        fontWeight: "bold",
        fontSize: 9 * screenSpaceScale,
        opacity: this.style.opacity ?? 1,
      });
    }
  }

  updatePosition(segment, notifyObservers = true) {
    // For regular stations, just use the current position
    this.doSetPosition(this.position, segment);
    if (notifyObservers) {
      this.notifyAllObservers();
    }
  }

  doSetPosition(position, segment) {
    this.position = position;
  }
}

export class StationMinor extends Station {
  constructor(position, stationA, stationB, style) {
    super(position, style || Styles.createStationMinorStyle());
    this.stationA = stationA;
    this.stationB = stationB;
    this.name = "minor station";
    this.doSnap = false;
    this.normalUnit = null;
    this.kind = "minor";
  }

  draw(segment) {
    if (this.path) {
      this.path.remove();
    }

    const minorStationSize = this.style.minorStationSize;
    this.path = new paper.Path({
      segments: [
        this.position,
        this.position.add(this.normalUnit.multiply(minorStationSize)),
      ],
      strokeColor: this.isSelected
        ? this.style.selectionColor
        : this.style.strokeColor,
      strokeWidth: this.isSelected
        ? this.style.strokeWidth + 1.5 * (this.style.screenSpaceScale ?? 1)
        : this.style.strokeWidth,
      strokeCap: "round",
      opacity: segment?.path?.opacity ?? 1,
    });
  }

  direction() {
    return this.path.lastSegment.point
      .subtract(this.path.firstSegment.point)
      .normalize();
  }

  doSetPosition(position, segment) {
    this.position = position;
  }

  updatePosition(segment, notifyObservers = true) {
    if (Number.isFinite(this.timelineX)) {
      const location = pointOnPathAtTimelineX(
        segment.path,
        this.timelineX,
        this.position.y,
      );
      this.position = location.point;
      this.offsetFactor = segment.path.length
        ? location.offset / segment.path.length
        : 0;
      this.normalUnit = segment.path.getNormalAt(location.offset)
        ?? new paper.Point(0, -1);
      if (notifyObservers) this.notifyAllObservers();
      return this.position;
    }

    const offsetFactor = segment.getOffsetOf(this.position) / segment.length();
    const offset = segment.path.length * offsetFactor;
    this.position = segment.path.getPointAt(offset);

    const previousStationInfo = segment.getPreviousStation(this.position);
    const nextStationInfo = segment.getNextStation(this.position);
    const stationsAuto = segment.getStationsBetween(
      previousStationInfo.station,
      nextStationInfo.station
    );

    const offsetA = previousStationInfo.offset;
    const offsetB = nextStationInfo.offset;
    const totalLength = offsetB - offsetA;
    const distanceBetweenStations = totalLength / (stationsAuto.length + 1);
    const orderNr = stationsAuto.indexOf(this);
    const stationOffset = distanceBetweenStations * (orderNr + 1) + offsetA;

    const position = segment.path.getPointAt(stationOffset);
    if (position) {
      this.position = position;
      this.offsetFactor = segment.getOffsetOf(position) / segment.length();
      this.normalUnit = segment.path.getNormalAt(stationOffset);

      if (notifyObservers) {
        this.notifyAllObservers();
      }
    }

    return this.position;
  }
}

export class StationSegment extends Station {
  constructor(offsetFactor, style) {
    super(new paper.Point(0, 0), style);
    this.offsetFactor = offsetFactor;
    this.doSnap = false;
  }

  doSetPosition(position, segment) {
    this.offsetFactor = segment.getOffsetOf(position) / segment.length();
  }

  updatePosition(segment, notifyObservers = true) {
    const distanceStation = segment.path.length * this.offsetFactor;
    this.position = segment.path.getPointAt(distanceStation);

    if (notifyObservers) {
      this.notifyAllObservers();
    }

    return this.position;
  }
}

// Factory functions
export function createStation(position, style) {
  return new Station(position, style);
}

export function createStationSegment(offsetFactor, style) {
  return new StationSegment(offsetFactor, style);
}

export function createStationMinor(position, stationA, stationB, style) {
  return new StationMinor(position, stationA, stationB, style);
}
