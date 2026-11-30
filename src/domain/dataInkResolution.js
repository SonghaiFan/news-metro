const PREVIEW_SIZE = 192;
const PREVIEW_PADDING = 24;
const STATION_RADIUS = 3;
const ROUTE_WIDTH = 2.5;
export const MINIMUM_DATA_INK_RATIO = 0.05;

const DEFAULT_RESOLUTION_STEPS = Object.freeze([
  0.1, 0.12, 0.14, 0.17, 0.21, 0.25, 0.3, 0.36, 0.43, 0.52, 0.62, 0.74, 0.89,
  1, 1.2, 1.44, 1.73, 2.07, 2.49, 2.99, 3.58, 4.3, 5.16, 6.19, 7.43, 8.92, 10.7, 12,
]);

function pointBounds(points) {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return {
    left: Math.min(...xs), right: Math.max(...xs),
    top: Math.min(...ys), bottom: Math.max(...ys),
  };
}

function previewProjector(frame) {
  const points = frame.projections?.map(({ position }) => position)
    .filter(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))
    ?? frame.stations.map(({ position }) => position);
  if (!points.length) return null;
  const bounds = pointBounds(points);
  const span = Math.max(1, bounds.right - bounds.left, bounds.bottom - bounds.top);
  const usableSize = PREVIEW_SIZE - PREVIEW_PADDING * 2;
  const scale = usableSize / span;
  return ({ x, y }) => ({
    x: PREVIEW_PADDING + (x - bounds.left) * scale + (usableSize - (bounds.right - bounds.left) * scale) / 2,
    y: PREVIEW_PADDING + (y - bounds.top) * scale + (usableSize - (bounds.bottom - bounds.top) * scale) / 2,
  });
}

/** Estimates the ink occupied by stations and route strokes in the square Explore card. */
export function measureFrameDataInk(frame, { resolutionZoom = 1 } = {}) {
  const project = previewProjector(frame);
  if (!project || !frame.stations.length) return { ratio: 0, stationCount: 0 };
  // MetroFlow sizes its world-space strokes inversely to the committed
  // resolution. The card is cropped from frame coordinates, so this factor
  // remains visible in the exported square after camera scale cancels out.
  const styleScale = 1 / Math.max(0.1, resolutionZoom);
  const stationById = new Map(frame.stations.map((station) => [station.id, station]));
  const stationInk = frame.stations.length * Math.PI * (STATION_RADIUS * styleScale) ** 2;
  const routeInk = (frame.tracks ?? []).reduce((total, track) => {
    const stations = track.stationIds.map((stationId) => stationById.get(stationId)).filter(Boolean);
    const length = stations.slice(1).reduce((sum, station, index) => {
      const previous = project(stations[index].position);
      const current = project(station.position);
      return sum + Math.hypot(current.x - previous.x, current.y - previous.y);
    }, 0);
    return total + length * ROUTE_WIDTH * styleScale;
  }, 0);
  return {
    ratio: Math.min(1, (stationInk + routeInk) / PREVIEW_SIZE ** 2),
    stationCount: frame.stations.length,
  };
}

function candidateResolutions(startZoom) {
  const baseline = Math.max(0.1, Math.min(12, startZoom));
  const lower = DEFAULT_RESOLUTION_STEPS.filter((zoom) => zoom < baseline).reverse();
  const higher = DEFAULT_RESOLUTION_STEPS.filter((zoom) => zoom > baseline);
  return [...new Set([baseline, ...lower, ...higher])];
}

/**
 * Finds the nearest committed resolution whose rendered station and route ink
 * reaches the requested share of the square Explore card. It evaluates both
 * sides of the hint because a lower collision resolution makes MetroFlow's
 * world-space marks more substantial, while a higher one may expose stations.
 */
export function selectDataInkResolution({ buildFrame, startZoom = 1 }) {
  let selected = null;
  let bestMeasurement = null;
  for (const zoom of candidateResolutions(startZoom)) {
    const frame = buildFrame(zoom);
    const measurement = measureFrameDataInk(frame, { resolutionZoom: zoom });
    const articleCount = frame.projections?.length ?? frame.stations.length;
    const candidate = {
      zoom,
      ...measurement,
      articleCount,
      isThresholdMet: measurement.ratio >= MINIMUM_DATA_INK_RATIO,
      canIncreaseDetail: frame.stations.length < articleCount,
    };
    if (!bestMeasurement || candidate.ratio > bestMeasurement.ratio) bestMeasurement = candidate;
    selected ??= candidate;
    if (candidate.isThresholdMet) return candidate;
  }
  return bestMeasurement ?? selected ?? {
    zoom: startZoom, ratio: 0, stationCount: 0, articleCount: 0,
    isThresholdMet: false, canIncreaseDetail: false,
  };
}
