import paper from "paper";

export function pointerViewPoint(canvas, toolEvent) {
  const nativeEvent = toolEvent.event;
  if (!nativeEvent) return paper.view.projectToView(toolEvent.point);
  const bounds = canvas.getBoundingClientRect();
  return new paper.Point(nativeEvent.clientX - bounds.left, nativeEvent.clientY - bounds.top);
}

export function enableMouseWheelZoom(
  canvas,
  zoomAtViewPoint,
  { onInteractionStart, onInteractionEnd, beforeZoom, onZoom, settleDelay = 120 } = {},
) {
  let settleTimer = null;
  const handleWheel = (event) => {
    event.preventDefault();
    onInteractionStart?.();
    if (settleTimer !== null) clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = null;
      onInteractionEnd?.();
    }, settleDelay);
    const bounds = canvas.getBoundingClientRect();
    const viewPoint = new paper.Point(event.clientX - bounds.left, event.clientY - bounds.top);
    const requestedFactor = Math.exp(Math.max(-100, Math.min(100, event.deltaY)) * -0.002);
    const factor = beforeZoom?.(requestedFactor, event) ?? requestedFactor;
    const previousZoom = paper.view.zoom;
    zoomAtViewPoint(factor, viewPoint);
    onZoom?.(paper.view.zoom / previousZoom, event);
  };
  canvas.addEventListener("wheel", handleWheel, { passive: false });
  return () => {
    if (settleTimer !== null) clearTimeout(settleTimer);
    canvas.removeEventListener("wheel", handleWheel);
  };
}

export function setCanvasCursor(canvas, cursor) {
  if (canvas.dataset.mapCursor === cursor) return;
  canvas.dataset.mapCursor = cursor;
}
