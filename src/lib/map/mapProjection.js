import { ARTICLE_MAP_BOUNDS } from "@/domain/frameCoordinates.js";

const SEMANTIC_COORDINATE_SUM = ARTICLE_MAP_BOUNDS.top + ARTICLE_MAP_BOUNDS.bottom;

export function projectMapPoint(point, verticalTime = false) {
  if (!verticalTime) return { x: point.x, y: point.y };
  return { x: SEMANTIC_COORDINATE_SUM - point.y, y: point.x };
}

export function unprojectMapPoint(point, verticalTime = false) {
  if (!verticalTime) return { x: point.x, y: point.y };
  return { x: point.y, y: SEMANTIC_COORDINATE_SUM - point.x };
}

function orientViewport(viewport, verticalTime) {
  if (!viewport || !verticalTime) return viewport;
  return { width: viewport.height, height: viewport.width };
}

export function projectMapCamera(camera, verticalTime = false) {
  if (!camera?.center) return camera;
  return {
    ...camera,
    center: projectMapPoint(camera.center, verticalTime),
    ...(camera.viewport
      ? { viewport: orientViewport(camera.viewport, verticalTime) }
      : {}),
  };
}

export function unprojectMapCamera(camera, verticalTime = false) {
  if (!camera?.center) return camera;
  return {
    ...camera,
    center: unprojectMapPoint(camera.center, verticalTime),
    ...(camera.viewport
      ? { viewport: orientViewport(camera.viewport, verticalTime) }
      : {}),
  };
}

export function unprojectMapBounds(bounds, verticalTime = false) {
  if (!verticalTime) return bounds;
  return {
    left: bounds.top,
    right: bounds.bottom,
    top: SEMANTIC_COORDINATE_SUM - bounds.right,
    bottom: SEMANTIC_COORDINATE_SUM - bounds.left,
  };
}
