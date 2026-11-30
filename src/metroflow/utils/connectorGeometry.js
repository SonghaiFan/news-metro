import paper from "paper";

const DEFAULT_STROKE_COLOR = "#30303a";
const WHITE = "#ffffff";

function finiteNonNegative(value) {
  return Number.isFinite(value) && value >= 0;
}

/**
 * Draw one connector as two independent layers:
 * - `border`: a stroked tube that belongs below station circles;
 * - `cover`: a narrower, unstroked white tube that belongs above them.
 *
 * Keeping the layers separate lets callers establish the correct map order
 * without coupling connector geometry to a particular canvas or component.
 */
export function createConnectorTube({
  start,
  end,
  radiusA,
  radiusB,
  strokeWidthA,
  strokeWidthB,
  strokeColor = DEFAULT_STROKE_COLOR,
  fillColor = WHITE,
  metadata = {},
}) {
  if (
    !start
    || !end
    || !finiteNonNegative(radiusA)
    || !finiteNonNegative(radiusB)
    || !finiteNonNegative(strokeWidthA)
    || !finiteNonNegative(strokeWidthB)
  ) {
    return null;
  }

  const difference = end.subtract(start);
  const stationRadius = Math.min(radiusA, radiusB);
  if (difference.length <= stationRadius + 0.5) return null;

  // Connected stations currently share a marker style. Taking the smaller
  // value is a safe fallback if mixed marker styles are introduced later.
  const strokeWidth = Math.min(strokeWidthA, strokeWidthB);
  const direction = difference.normalize();
  const normal = direction.rotate(90);
  const borderHalfWidth = Math.max(
    strokeWidth,
    stationRadius - strokeWidth / 2,
  ) / 2;
  const coverHalfWidth = Math.max(0.1, borderHalfWidth - strokeWidth / 2);

  const rectangle = (halfWidth, style, layer) => {
    const offset = normal.multiply(halfWidth);
    const path = new paper.Path({
      segments: [
        start.add(offset),
        end.add(offset),
        end.subtract(offset),
        start.subtract(offset),
      ],
      closed: true,
      ...style,
    });
    path.data = { ...metadata, connectorLayer: layer };
    return path;
  };

  const border = rectangle(borderHalfWidth, {
    fillColor,
    strokeColor,
    strokeWidth,
    strokeJoin: "round",
  }, "border");
  const cover = rectangle(coverHalfWidth, {
    fillColor,
    strokeWidth: 0,
  }, "cover");

  return { border, cover, paths: [border, cover] };
}
