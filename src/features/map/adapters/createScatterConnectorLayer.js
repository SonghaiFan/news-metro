import { MINOR_RADIUS } from "@/lib/map/displayResolution";
import { createConnectorTube } from "@/metroflow/utils/connectorGeometry";

/** Owns the lifecycle and z-order of Paper connector tubes. */
export function createScatterConnectorLayer({
  getGeometryZoom,
  getResolution,
  stationFillColor,
  stationStrokeColor,
}) {
  let connectorVisuals = [];

  const clear = () => {
    connectorVisuals.forEach(({ border, cover }) => {
      border?.remove();
      cover?.remove();
    });
    connectorVisuals = [];
  };

  const rebuild = () => {
    clear();
    getResolution().connectors.forEach(([first, second]) => {
      const stationRadius = MINOR_RADIUS / getGeometryZoom();
      const stationStroke = 2 / getGeometryZoom();
      const firstFill = stationFillColor(first.members);
      const secondFill = stationFillColor(second.members);
      const firstStroke = stationStrokeColor(first.members);
      const secondStroke = stationStrokeColor(second.members);
      const tube = createConnectorTube({
        start: first.center,
        end: second.center,
        radiusA: stationRadius,
        radiusB: stationRadius,
        strokeWidthA: stationStroke,
        strokeWidthB: stationStroke,
        strokeColor: firstStroke === secondStroke ? firstStroke : "#30303a",
        fillColor: firstFill === secondFill ? firstFill : "#ffffff",
        metadata: {
          mapElement: "display-connector",
          stationIds: [first.id, second.id],
        },
      });
      if (!tube) return;
      connectorVisuals.push({ border: tube.border, cover: tube.cover });
    });
  };

  const bringBordersToFront = () => {
    connectorVisuals.forEach(({ border }) => border?.bringToFront());
  };
  const bringCoversToFront = () => {
    connectorVisuals.forEach(({ cover }) => cover?.bringToFront());
  };

  return { bringBordersToFront, bringCoversToFront, clear, rebuild };
}
