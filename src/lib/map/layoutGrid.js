import { ARTICLE_MAP_BOUNDS } from "@/domain/frameCoordinates.js";

const BASE_GRID_STEP = 24;
const MIN_GRID_STEP = 8;
const MAX_GRID_STEP = 64;

export function layoutGridForResolution(resolutionZoom = 1) {
  const safeZoom = Math.max(0.1, Number.isFinite(resolutionZoom) ? resolutionZoom : 1);
  const rawStep = BASE_GRID_STEP / Math.sqrt(safeZoom);
  const step = Math.max(
    MIN_GRID_STEP,
    Math.min(MAX_GRID_STEP, Math.round(rawStep / 4) * 4),
  );
  return {
    origin: { x: ARTICLE_MAP_BOUNDS.left, y: ARTICLE_MAP_BOUNDS.top },
    step,
  };
}

export function snapMapPoint(point, layoutGrid) {
  if (!layoutGrid?.origin || !Number.isFinite(layoutGrid.step) || layoutGrid.step <= 0) {
    return { x: point.x, y: point.y };
  }
  const { origin, step } = layoutGrid;
  return {
    x: origin.x + Math.round((point.x - origin.x) / step) * step,
    y: origin.y + Math.round((point.y - origin.y) / step) * step,
  };
}
