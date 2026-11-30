function finitePoint(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y);
}

function finiteSize(size) {
  return size
    && Number.isFinite(size.width)
    && Number.isFinite(size.height)
    && size.width > 0
    && size.height > 0;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function constrainAxis(center, halfViewport, minimum, maximum) {
  const minimumCenter = minimum + halfViewport;
  const maximumCenter = maximum - halfViewport;

  // Once the camera has zoomed far enough out that the fixed frame is smaller
  // than the viewport, it is context on the infinite canvas rather than a
  // camera boundary. Keeping the requested centre also preserves pointer-led
  // zoom instead of making the map snap back to the frame centre.
  if (minimumCenter > maximumCenter) return center;
  return clamp(center, minimumCenter, maximumCenter);
}

function constraintSize(constraint) {
  const width = Number(constraint?.right) - Number(constraint?.left);
  const height = Number(constraint?.bottom) - Number(constraint?.top);
  return width > 0 && height > 0 ? { width, height } : null;
}

/** Capture the project-space rectangle visible when the user fixes a frame. */
export function createViewportConstraint(camera, viewSize) {
  if (!finitePoint(camera?.center)
    || !Number.isFinite(camera?.zoom)
    || camera.zoom <= 0
    || !finiteSize(viewSize)) return null;

  const halfWidth = viewSize.width / (2 * camera.zoom);
  const halfHeight = viewSize.height / (2 * camera.zoom);
  return {
    left: camera.center.x - halfWidth,
    right: camera.center.x + halfWidth,
    top: camera.center.y - halfHeight,
    bottom: camera.center.y + halfHeight,
    capturedZoom: camera.zoom,
  };
}

/** Project the immutable frame rectangle into the camera's current viewport. */
export function viewportRectForConstraint(camera, viewSize, constraint) {
  if (!constraint
    || !finitePoint(camera?.center)
    || !Number.isFinite(camera?.zoom)
    || camera.zoom <= 0
    || !finiteSize(viewSize)) return null;

  const frameSize = constraintSize(constraint);
  if (!frameSize) return null;
  return {
    left: (constraint.left - camera.center.x) * camera.zoom + viewSize.width / 2,
    top: (constraint.top - camera.center.y) * camera.zoom + viewSize.height / 2,
    width: frameSize.width * camera.zoom,
    height: frameSize.height * camera.zoom,
  };
}

/**
 * Keep a zoomed-in camera inside the fixed frame. The fixed frame is a data
 * scope, not a minimum camera zoom: once it is smaller than the viewport, the
 * camera may keep zooming and moving normally on the infinite canvas.
 */
export function constrainViewport(camera, viewSize, constraint) {
  if (!constraint || !finitePoint(camera?.center) || !finiteSize(viewSize)) {
    return camera;
  }

  const frameSize = constraintSize(constraint);
  if (!frameSize) return camera;

  const requestedZoom = Number.isFinite(camera.zoom) && camera.zoom > 0
    ? camera.zoom
    : constraint.capturedZoom;
  const zoom = requestedZoom;
  const halfWidth = viewSize.width / (2 * zoom);
  const halfHeight = viewSize.height / (2 * zoom);

  return {
    center: {
      x: constrainAxis(
        camera.center.x,
        halfWidth,
        constraint.left,
        constraint.right,
      ),
      y: constrainAxis(
        camera.center.y,
        halfHeight,
        constraint.top,
        constraint.bottom,
      ),
    },
    zoom,
  };
}

/**
 * Preserve the user's actual camera while a responsive canvas changes size.
 * The immutable frame will simply occupy more or less screen space.
 */
export function resizeConstrainedViewport(
  camera,
  _previousSize,
  nextSize,
  constraint,
) {
  return constrainViewport(camera, nextSize, constraint);
}
