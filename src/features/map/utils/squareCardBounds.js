/** Centers a card around its content while keeping the presentation square. */
export function squareScreenRectangle(rectangle) {
  const width = rectangle.right - rectangle.left;
  const height = rectangle.bottom - rectangle.top;
  const side = Math.max(width, height);
  const centerX = (rectangle.left + rectangle.right) / 2;
  const centerY = (rectangle.top + rectangle.bottom) / 2;
  return {
    left: centerX - side / 2,
    top: centerY - side / 2,
    right: centerX + side / 2,
    bottom: centerY + side / 2,
  };
}

/** Includes every visible annotation before the card is made square. */
export function mergeCardContentBounds(frame, annotationBounds, includeArtwork = true) {
  if (!includeArtwork) return frame;
  return annotationBounds.reduce((content, annotation) => ({
    left: Math.min(content.left, annotation.left),
    top: Math.min(content.top, annotation.top),
    right: Math.max(content.right, annotation.right),
    bottom: Math.max(content.bottom, annotation.bottom),
  }), frame);
}
