import { bindLabelInteraction } from "@/metroflow/utils/labelInteraction";
import paper from "paper";
import { v4 as uuidv4 } from "uuid";
import { Observable } from "@/metroflow/utils/util";
import { Segment } from "./segment";
import { Station, StationMinor } from "./station";
import { Styles } from "@/metroflow/utils/styles";
import {
  optimizeTextPosition,
  setManualTextPosition,
  updateStationLabelGuide,
} from "@/metroflow/utils/text";
import { limitMajorStationLabel } from "@/lib/map/labelText.js";
import {
  formatStationAnnotationDate,
  formatStationAnnotationTitle,
  STATION_ANNOTATION_CARD,
} from "@/lib/map/stationAnnotation.js";

const MAJOR_LABEL_MAX_SCREEN_WIDTH = 280;
function constrainPointTextWidth(text, maxWidth) {
  if (text.bounds.width <= maxWidth) return;
  const source = String(text.content).replace(/…$/, "");
  const words = source.split(/\s+/).filter(Boolean);
  while (words.length > 1 && text.bounds.width > maxWidth) {
    words.pop();
    text.content = `${words.join(" ")}…`;
  }
  if (text.bounds.width <= maxWidth) return;

  const characters = Array.from(words[0] ?? source);
  let lower = 1;
  let upper = characters.length;
  while (lower < upper) {
    const middle = Math.ceil((lower + upper) / 2);
    text.content = `${characters.slice(0, middle).join("")}…`;
    if (text.bounds.width <= maxWidth) lower = middle;
    else upper = middle - 1;
  }
  text.content = `${characters.slice(0, lower).join("")}…`;
}

function createMajorStationLabel(station, drawSettings) {
  const screenSpaceScale = station.style.screenSpaceScale ?? 1;
  const fontSize = (drawSettings.fontSize || 14) * screenSpaceScale;
  const shouldShowAnnotationCard = Boolean(station.coverImageUrl && drawSettings.showAnnotationCards);
  if (shouldShowAnnotationCard) return createCoverAnnotation(station, screenSpaceScale);
  const text = new paper.PointText({
    point: new paper.Point(0, 0),
    content: limitMajorStationLabel(station.name),
    justification: "center",
    fontFamily: "Georgia, 'Times New Roman', serif",
    fontSize,
    fontWeight: "normal",
    fillColor: "#111111",
  });
  text.position = new paper.Point(0, 0);
  constrainPointTextWidth(
    text,
    MAJOR_LABEL_MAX_SCREEN_WIDTH * screenSpaceScale,
  );

  const padding = new paper.Point(
    10 * screenSpaceScale,
    4 * screenSpaceScale,
  );
  const labelBounds = new paper.Rectangle(
    text.bounds.topLeft.subtract(padding),
    text.bounds.bottomRight.add(padding),
  );
  const background = new paper.Path.Rectangle({
    rectangle: labelBounds,
    radius: new paper.Size(
      5 * screenSpaceScale,
      5 * screenSpaceScale,
    ),
    fillColor: "#fffefd",
    strokeColor: "#54545e",
    strokeWidth: 1 * screenSpaceScale,
  });
  const label = new paper.Group([background, text]);
  label.position = station.position.add(
    station.textPositionRel
      || new paper.Point(0, station.style.stationRadius + fontSize),
  );
  label.data = {
    mapElement: "station-label",
    stationId: station.id,
    labelPositioned: false,
  };
  label.labelBackground = background;
  label.labelText = text;
  return label;
}

function createCoverAnnotation(station, screenSpaceScale) {
  const { width, height, imageSize, padding, textGap } = STATION_ANNOTATION_CARD;
  const cardWidth = width * screenSpaceScale;
  const cardHeight = height * screenSpaceScale;
  const cardPadding = padding * screenSpaceScale;
  const coverSize = imageSize * screenSpaceScale;
  const cardBounds = new paper.Rectangle(
    new paper.Point(-cardWidth / 2, -cardHeight / 2),
    new paper.Size(cardWidth, cardHeight),
  );
  const background = new paper.Path.Rectangle({
    rectangle: cardBounds,
    radius: new paper.Size(6 * screenSpaceScale, 6 * screenSpaceScale),
    fillColor: "#fffefd",
    strokeColor: "#c7c6c2",
    strokeWidth: 1 * screenSpaceScale,
  });
  const imageFrame = new paper.Path.Rectangle({
    rectangle: new paper.Rectangle(
      new paper.Point(cardBounds.left + cardPadding, cardBounds.center.y - coverSize / 2),
      new paper.Size(coverSize, coverSize),
    ),
    radius: new paper.Size(3 * screenSpaceScale, 3 * screenSpaceScale),
    fillColor: "#e6e4df",
  });
  const textLeft = imageFrame.bounds.right + textGap * screenSpaceScale;
  const maximumTextWidth = cardBounds.right - textLeft - cardPadding;
  const metadata = new paper.PointText({
    point: new paper.Point(textLeft, cardBounds.top + 20 * screenSpaceScale),
    content: formatStationAnnotationDate(station.annotationDate),
    justification: "left",
    fontFamily: "Georgia, 'Times New Roman', serif",
    fontSize: 10 * screenSpaceScale,
    fillColor: "#62616a",
  });
  const title = new paper.PointText({
    point: new paper.Point(textLeft, cardBounds.top + 41 * screenSpaceScale),
    content: formatStationAnnotationTitle(
      limitMajorStationLabel(station.annotationTitle ?? station.name, 20),
      station.annotationAdditionalArticleCount,
    ),
    justification: "left",
    fontFamily: "Georgia, 'Times New Roman', serif",
    fontSize: 12 * screenSpaceScale,
    leading: 14 * screenSpaceScale,
    fontWeight: "normal",
    fillColor: "#1d1c22",
  });
  const publisher = new paper.PointText({
    point: new paper.Point(textLeft, cardBounds.bottom - 13 * screenSpaceScale),
    content: station.annotationPublisher || "",
    justification: "left",
    fontFamily: "Arial, sans-serif",
    fontSize: 9 * screenSpaceScale,
    fillColor: "#76747a",
  });
  constrainPointTextWidth(title, maximumTextWidth);
  constrainPointTextWidth(publisher, maximumTextWidth);
  const raster = new paper.Raster(station.coverImageUrl);
  const imageClip = new paper.Group([imageFrame, raster]);
  imageClip.clipped = true;
  raster.onLoad = () => {
    const scale = Math.max(coverSize / raster.width, coverSize / raster.height);
    raster.scale(scale);
    raster.position = imageFrame.bounds.center;
    paper.view.update();
  };
  const label = new paper.Group([background, imageClip, metadata, title, publisher]);
  label.position = station.position.add(
    station.textPositionRel || new paper.Point(0, station.style.stationRadius + cardHeight / 2),
  );
  label.data = {
    mapElement: "station-label",
    stationId: station.id,
    labelPositioned: false,
  };
  label.labelBackground = background;
  label.labelText = title;
  return label;
}

export class Track {
  constructor() {
    this.segments = [];
    this.id = uuidv4();
    this.stations = [];
    this.stationsMajor = [];
    this.stationsMinor = [];
    this.role = "manual-route";
    this.segmentStyle = Styles.createSegmentStyle();
    this.stationStyle = Styles.createStationStyle();
    this.stationMinorStyle = Styles.createStationMinorStyle();
    this.stationMinorStyle.strokeColor = this.segmentStyle.strokeColor;
  }

  setStationRadius(radius) {
    this.stationStyle.stationRadius = radius;
  }

  setStationStrokeWidth(strokeWidth) {
    this.stationStyle.strokeWidth = strokeWidth;
  }

  setSegmentStyle(style) {
    this.segmentStyle = style;
    this.stationMinorStyle.strokeWidth = this.segmentStyle.strokeWidth;
    this.stationMinorStyle.strokeColor = this.segmentStyle.strokeColor;
    this.stationMinorStyle.minorStationSize =
      this.segmentStyle.strokeWidth * 2.0;
  }

  setStationStyle(style) {
    this.stationStyle = style;
  }

  createStationFree(position, previousStation) {
    const station = new Station(position, this.stationStyle);
    if (previousStation) {
      const segment = this.createSegment(previousStation, station);
      segment.draw();
    }
    this.stations.push(station);
    this.stationsMajor.push(station);
    station.draw();
    this.notifyObservers();
    return station;
  }

  createStationOnSegment(segment, offsetFactor) {
    // Ensure segment is drawn first
    if (!segment.path) {
      segment.draw();
    }
    const point = segment.path.getPointAt(segment.path.length * offsetFactor);
    const station = new Station(point, this.stationStyle);
    this.stations.push(station);
    this.stationsMajor.push(station);
    segment.addStation(station);
    this.notifyObservers();
    return station;
  }

  createSegment(stationA, stationB) {
    const segment = new Segment(stationA, stationB, this.segmentStyle);
    this.segments.push(segment);
    this.notifyObservers();
    return segment;
  }

  createStationMinorOnSegmentId(position, segmentId) {
    const segment = this.findSegment(segmentId);
    position = segment.path.getNearestPoint(position);
    return this.createStationMinor(position, segment);
  }

  createStationMinor(position, segment) {
    const nearestPoint = segment.path.getNearestPoint(position);
    const station = new StationMinor(
      nearestPoint,
      segment.stationA,
      segment.stationB,
      this.stationMinorStyle
    );
    segment.addStation(station);
    this.stations.push(station);
    this.stationsMinor.push(station);
    this.notifyObservers();
    return station;
  }

  segmentToStation(station) {
    return this.segments.find((s) => s.stationB.id === station.id) || null;
  }

  segmentFromStation(station) {
    return this.segments.find((s) => s.stationA.id === station.id) || null;
  }

  draw(drawSettings = {}) {
    // Draw segments
    this.segments.forEach((segment) => {
      const previous = this.segmentToStation(segment.stationA);
      segment.draw(previous, drawSettings);
    });

    // Draw minor stations
    this.stationsMinor.forEach((station) => {
      const segment = this.findSegmentForStation(station);
      station.draw(segment);
    });

    // Draw major stations
    this.stationsMajor.forEach((station) => station.draw());

  }

  createStationNames(drawSettings, paths = []) {
    const trackWidth = this.segmentStyle.strokeWidth;
    const isEditable = () => typeof drawSettings.isEditable === "function"
      ? drawSettings.isEditable()
      : drawSettings.editable !== false;
    this.stationsMajor.forEach((station) => {
      station.labelGuideElement?.remove();
      station.labelGuideElement = null;
      if (station.textElement) {
        station.textElement.remove();
      }
      if (!station.labelVisible) {
        station.textElement = null;
        return;
      }

      const text = createMajorStationLabel(station, drawSettings);

      station.textElement = text;
      bindLabelInteraction(text, station, { isEditable, paths, trackWidth, onCommit: drawSettings.onLabelDragEnd });
    });

    if (drawSettings.minorStationText) {
      this.stationsMinor.forEach((station) => {
        if (station.textElement) {
          station.textElement.remove();
        }

        const direction = station.direction();
        const text = new paper.PointText({
          point: station.position.add(
            station.textPositionRel ||
              direction.multiply(station.style.minorStationSize * 1.2)
          ),
          content: station.name,
          fontSize: drawSettings.minorFontSize || 10,
          fillColor: "black",
        });

        station.textElement = text;
        bindLabelInteraction(text, station, { isEditable, paths, trackWidth, onCommit: drawSettings.onLabelDragEnd });
      });
    }
  }

  positionStationNames(paths, drawSettings, allStations, labelStations = allStations) {
    this.stationsMajor.forEach((station) => {
      if (!station.textElement) return;
      if (drawSettings.fast && station.textPositionRel) {
        station.textElement.position = station.position.add(station.textPositionRel);
      } else if (drawSettings.calcTextPositions) {
        optimizeTextPosition(
          station.textElement,
          station,
          paths,
          allStations,
          labelStations,
          this.segmentStyle.strokeWidth,
        );
      }
      updateStationLabelGuide(station.textElement, station);
    });
  }

  lastAddedStation() {
    return this.stationsMajor[this.stationsMajor.length - 1] || null;
  }

  connectedStations(station) {
    const stations = [];
    this.segments.forEach((segment) => {
      if (segment.stationA === station) {
        stations.push(segment.stationB);
      } else if (segment.stationB === station) {
        stations.push(segment.stationA);
      }
    });
    return stations;
  }

  allPaths() {
    const paths = [];
    for (const i in this.segments) {
      paths.push(this.segments[i].path);
    }
    return paths;
  }

  findSegmentForStation(station) {
    return this.segments.find((segment) =>
      segment.stations.some((s) => s.id === station.id)
    );
  }

  findStation(id) {
    return this.stations.find((station) => station.id === id);
  }

  findStationByPathId(pathId) {
    return this.stations.find(
      (station) =>
        (station.path && station.path.id === pathId)
        || (station.badgeElement && station.badgeElement.id === pathId)
    );
  }

  findSegment(id) {
    return this.segments.find((segment) => segment.id === id);
  }

  findSegmentByPathId(pathId) {
    return this.segments.find(
      (segment) => segment.path && segment.path.id === pathId
    );
  }

  findSegmentsForStation(station) {
    return this.segments.filter((segment) =>
      segment.stations.some((s) => s.id === station.id)
    );
  }

  notifyObservers() {
    // Implement observer pattern if needed
  }

  handleStationCreation(point, snapEnabled = true) {
    // Try to create station on existing segment first
    const hitResult = paper.project.hitTest(point, {
      segments: true,
      stroke: true,
      fill: true,
      tolerance: 5,
    });

    let station;
    if (hitResult && hitResult.item) {
      const segment = this.findSegmentByPathId(hitResult.item.id);
      if (segment) {
        const offsetFactor = segment.getOffsetOf(point) / segment.length();
        station = this.createStationOnSegment(segment, offsetFactor);
        station.doSnap = false; // Disable snapping for segment-bound stations
      }
    }

    if (!station) {
      // Create free station if no segment hit
      station = this.createStationFree(point);
      station.doSnap = snapEnabled;
    }

    return station;
  }

  handleMinorStationCreation(point, segment) {
    if (!segment) return null;

    const station = this.createStationMinor(point, segment);
    station.doSnap = false;
    station.name = "minor station";

    // Auto-position the station along the segment
    const previousStation = segment.getPreviousStation(point);
    const nextStation = segment.getNextStation(point);
    const stationsAuto = segment.getStationsBetween(
      previousStation.station,
      nextStation.station
    );
    const totalLength = nextStation.offset - previousStation.offset;
    const distanceBetweenStations = totalLength / (stationsAuto.length + 1);
    const orderNr = stationsAuto.indexOf(station);
    const stationOffset =
      distanceBetweenStations * (orderNr + 1) + previousStation.offset;

    const position = segment.path.getPointAt(stationOffset);
    if (position) {
      station.setPosition(position);
    }

    return station;
  }

  deselectAllStations() {
    this.stations.forEach((station) => station.deselect());
  }
}

export function createTrack() {
  const track = new Track();
  Object.assign(track, new Observable());
  return track;
}
