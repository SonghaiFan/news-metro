export const DEFAULT_CROP_FRAME = Object.freeze({
  left: 0.1,
  top: 0.1,
  right: 0.9,
  bottom: 0.9,
});

export const FULL_CROP_FRAME = Object.freeze({
  left: 0,
  top: 0,
  right: 1,
  bottom: 1,
});

export const MIN_CROP_FRAME_SPAN = 0.16;

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function moveCropFrame(frame, deltaX, deltaY) {
  const width = frame.right - frame.left;
  const height = frame.bottom - frame.top;
  const left = clamp(frame.left + deltaX, 0, 1 - width);
  const top = clamp(frame.top + deltaY, 0, 1 - height);
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
  };
}

export function resizeCropFrame(frame, handle, deltaX, deltaY) {
  const next = { ...frame };
  if (handle.includes("w")) {
    next.left = clamp(frame.left + deltaX, 0, frame.right - MIN_CROP_FRAME_SPAN);
  }
  if (handle.includes("e")) {
    next.right = clamp(frame.right + deltaX, frame.left + MIN_CROP_FRAME_SPAN, 1);
  }
  if (handle.includes("n")) {
    next.top = clamp(frame.top + deltaY, 0, frame.bottom - MIN_CROP_FRAME_SPAN);
  }
  if (handle.includes("s")) {
    next.bottom = clamp(frame.bottom + deltaY, frame.top + MIN_CROP_FRAME_SPAN, 1);
  }
  return next;
}

export function cropFrameStyle(frame) {
  return {
    left: `${frame.left * 100}%`,
    top: `${frame.top * 100}%`,
    width: `${(frame.right - frame.left) * 100}%`,
    height: `${(frame.bottom - frame.top) * 100}%`,
  };
}

/** Tightest editable crop containing the supplied canvas-view points. */
export function cropFrameAroundPoints(
  points,
  surface,
  padding = 0,
  minimumSpan = MIN_CROP_FRAME_SPAN,
) {
  if (!points?.length || !surface) return null;
  const width = surface.right - surface.left;
  const height = surface.bottom - surface.top;
  if (!(width > 0) || !(height > 0)) return null;
  const finite = points.filter(({ x, y }) => Number.isFinite(x) && Number.isFinite(y));
  if (!finite.length) return null;
  const minX = Math.min(...finite.map(({ x }) => x)) - padding;
  const maxX = Math.max(...finite.map(({ x }) => x)) + padding;
  const minY = Math.min(...finite.map(({ y }) => y)) - padding;
  const maxY = Math.max(...finite.map(({ y }) => y)) + padding;
  const fitSpan = (start, end, origin, span) => {
    let low = clamp((start - origin) / span, 0, 1);
    let high = clamp((end - origin) / span, 0, 1);
    if (high - low >= minimumSpan) return [low, high];
    const center = (low + high) / 2;
    low = clamp(center - minimumSpan / 2, 0, 1 - minimumSpan);
    high = low + minimumSpan;
    return [low, high];
  };
  const [left, right] = fitSpan(minX, maxX, surface.left, width);
  const [top, bottom] = fitSpan(minY, maxY, surface.top, height);
  return { left, top, right, bottom };
}

/** Keep a saved crop attached to the same logical map area when mobile rotates it. */
export function reorientCropFrame(frame, fromVertical, toVertical) {
  if (!frame || Boolean(fromVertical) === Boolean(toVertical)) return frame;
  const inverted = (value) => Number((1 - value).toFixed(6));
  if (toVertical) {
    return {
      left: inverted(frame.bottom),
      top: frame.left,
      right: inverted(frame.top),
      bottom: frame.right,
    };
  }
  return {
    left: frame.top,
    top: inverted(frame.right),
    right: frame.bottom,
    bottom: inverted(frame.left),
  };
}

export function responsiveViewportZoom(
  zoom,
  previousSize,
  nextSize,
  minimum = 0.1,
  maximum = 12,
) {
  const previousWidth = Number(previousSize?.width);
  const previousHeight = Number(previousSize?.height);
  const nextWidth = Number(nextSize?.width);
  const nextHeight = Number(nextSize?.height);
  if (
    !Number.isFinite(zoom)
    || previousWidth <= 0
    || previousHeight <= 0
    || nextWidth <= 0
    || nextHeight <= 0
  ) {
    return zoom;
  }

  // Match the limiting canvas dimension, like an image crop tool using
  // "contain". The same map area remains visible when a panel or window
  // changes size instead of keeping a stale pixel zoom.
  const scale = Math.min(
    nextWidth / previousWidth,
    nextHeight / previousHeight,
  );
  return clamp(zoom * scale, minimum, maximum);
}
