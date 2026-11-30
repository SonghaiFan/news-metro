import { v4 as uuidv4 } from "uuid";
import { Observable } from "@/metroflow/utils/util";
import { createConnectorTube } from "@/metroflow/utils/connectorGeometry";

export class Connection extends Observable {
  constructor(stationA, stationB) {
    super();
    this.stationA = stationA;
    this.stationB = stationB;
    this.id = uuidv4();
    this.paths = [];
    this.borderPath = null;
    this.coverPath = null;
    this.role = "connection";
    this.semanticNodeId = null;
    this.fixedLength = stationA && stationB
      ? stationA.position.getDistance(stationB.position)
      : null;
  }

  allPaths() {
    return this.paths;
  }

  bringBorderToFront() {
    this.borderPath?.bringToFront();
  }

  bringCoverToFront() {
    this.coverPath?.bringToFront();
  }

  clearPaths() {
    this.paths.forEach((path) => path.remove());
    this.paths = [];
    this.borderPath = null;
    this.coverPath = null;
  }

  preferredIdentityLength() {
    const radiusA = this.stationA?.style?.stationRadius;
    const radiusB = this.stationB?.style?.stationRadius;
    if (!Number.isFinite(radiusA) || !Number.isFinite(radiusB)) {
      return this.fixedLength;
    }
    return radiusA + radiusB + Math.min(radiusA, radiusB);
  }

  draw() {
    this.clearPaths();

    const {
      stationRadius: stationRadiusA,
      strokeWidth: stationStrokeWidthA,
    } = this.stationA.style;
    const {
      stationRadius: stationRadiusB,
      strokeWidth: stationStrokeWidthB,
    } = this.stationB.style;
    const metadata = {
      mapElement: "identity-connector",
      connectionId: this.id,
      semanticNodeId: this.semanticNodeId,
      stationIds: [this.stationA.id, this.stationB.id],
    };

    const tube = createConnectorTube({
      start: this.stationA.position,
      end: this.stationB.position,
      radiusA: stationRadiusA,
      radiusB: stationRadiusB,
      strokeWidthA: stationStrokeWidthA,
      strokeWidthB: stationStrokeWidthB,
      strokeColor: this.stationA.style.strokeColor
        ?? this.stationB.style.strokeColor,
      fillColor: this.stationA.style.fillColor
        ?? this.stationB.style.fillColor
        ?? "#ffffff",
      metadata,
    });
    if (!tube) return;

    this.borderPath = tube.border;
    this.coverPath = tube.cover;
    this.paths = tube.paths;
  }

  remove() {
    this.clearPaths();
    this.notifyBeforeRemove();
  }
}

// Factory function
export function createConnection(stationA, stationB) {
  return new Connection(stationA, stationB);
}
