import paper from "paper";
import { mergeCardContentBounds } from "./squareCardBounds.js";

const PAPER_PADDING = Object.freeze({ top: 34, right: 34, bottom: 34, left: 34 });
const CAPTION_SAFE_AREA = 190;

function screenRectangle(bounds) {
  if (!bounds || !paper.view?.viewSize) return null;
  const first = paper.view.projectToView(new paper.Point(bounds.left, bounds.top));
  const second = paper.view.projectToView(new paper.Point(bounds.right, bounds.bottom));
  return {
    left: Math.min(first.x, second.x),
    top: Math.min(first.y, second.y),
    right: Math.max(first.x, second.x),
    bottom: Math.max(first.y, second.y),
  };
}

function rectangleFromPaperBounds(bounds) {
  if (!bounds) return null;
  return {
    left: bounds.left,
    top: bounds.top,
    right: bounds.right,
    bottom: bounds.bottom,
  };
}

/** Converts an immutable project-space artboard into its current camera rectangle. */
export function projectRectangleToScreen(rectangle) {
  return screenRectangle(rectangle);
}

export function mapPaperAnnotationScreenRects() {
  const labels = paper.project?.activeLayer?.getItems({
    match: (item) => item.data?.mapElement === "station-label",
  }) ?? [];
  return labels
    .map((label) => screenRectangle(label.bounds))
    .filter((rectangle) => rectangle !== null);
}

/**
 * Builds the Explore artboard in project coordinates. Capture this only when
 * Explore opens or after an explicit map layout edit; camera zoom then becomes
 * a pure transform of the same square.
 */
export function mapPaperProjectRect(frameBounds, {
  includeArtwork = true,
  captionSafeArea = CAPTION_SAFE_AREA,
} = {}) {
  if (!frameBounds || !paper.view?.zoom) return null;
  const labels = paper.project?.activeLayer?.getItems({
    match: (item) => item.data?.mapElement === "station-label",
  }) ?? [];
  const annotations = labels
    .map((label) => rectangleFromPaperBounds(label.bounds))
    .filter((rectangle) => rectangle !== null);
  const content = mergeCardContentBounds(frameBounds, annotations, includeArtwork);
  const padding = {
    left: PAPER_PADDING.left / paper.view.zoom,
    top: captionSafeArea / paper.view.zoom,
    right: PAPER_PADDING.right / paper.view.zoom,
    bottom: PAPER_PADDING.bottom / paper.view.zoom,
  };
  const padded = {
    left: content.left - padding.left,
    top: content.top - padding.top,
    right: content.right + padding.right,
    bottom: content.bottom + padding.bottom,
  };
  const side = Math.max(padded.right - padded.left, padded.bottom - padded.top);
  const left = (padded.left + padded.right - side) / 2;
  const top = padded.top;
  return { left, top, right: left + side, bottom: top + side };
}

/** Returns the square visible card crop, including Paper-rendered labels and a caption-safe margin. */
export function mapPaperScreenRect(frameBounds, {
  includeArtwork = true,
} = {}) {
  const projectRect = mapPaperProjectRect(frameBounds, { includeArtwork });
  return projectRect ? projectRectangleToScreen(projectRect) : null;
}
