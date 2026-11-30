import paper from "paper";

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 12;

export function createMetroCameraNavigation({
  constrainView,
  notifyViewChange,
  stopCameraAnimations,
}) {
  let focusAnimationFrame = null;

  const stopFocus = () => {
    if (focusAnimationFrame === null) return;
    cancelAnimationFrame(focusAnimationFrame);
    focusAnimationFrame = null;
  };
  const fit = ({ padding = 56, bottomPadding = 108, maxZoom = 1.6, viewport = null, duration = 0, onComplete = null, bounds: requestedBounds = null } = {}) => {
    stopCameraAnimations();
    const bounds = requestedBounds ?? paper.project?.activeLayer?.strokeBounds;
    const viewSize = paper.view?.viewSize;
    if (!bounds || !viewSize || bounds.width <= 0 || bounds.height <= 0) { onComplete?.(); return; }
    const frame = viewport ?? { left: 0, top: 0, width: viewSize.width, height: viewSize.height };
    const availableHeight = frame.height - padding - bottomPadding;
    const zoom = Math.max(0.1, Math.min(
      maxZoom,
      (frame.width - padding * 2) / bounds.width,
      availableHeight / bounds.height,
    ));
    const center = bounds.center.add(
      new paper.Point(
        (viewSize.width / 2 - frame.left - frame.width / 2) / zoom,
        (viewSize.height / 2 - frame.top - frame.height / 2 + (bottomPadding - padding) / 2) / zoom,
      ),
    );
    if (duration > 0) {
      focus(center, { zoom, exactZoom: true, duration, easing: "in-out", onComplete });
      return;
    }
    paper.view.zoom = zoom;
    paper.view.center = center;
    constrainView();
    paper.view.update();
    notifyViewChange();
    onComplete?.();
  };
  const zoom = (factor) => {
    stopCameraAnimations();
    paper.view.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, paper.view.zoom * factor));
    constrainView();
    paper.view.update();
    notifyViewChange();
  };
  const focus = (point, {
    zoom: requestedZoom = 1.35,
    duration = 320,
    exactZoom = false,
    easing = "out",
    onFrame = null,
    onComplete = null,
  } = {}) => {
    if (!paper.view || !point) return;
    stopCameraAnimations();
    const startCenter = paper.view.center.clone();
    const targetCenter = new paper.Point(point.x, point.y);
    const startZoom = paper.view.zoom;
    const targetZoom = Math.max(MIN_ZOOM, Math.min(
      MAX_ZOOM,
      exactZoom ? requestedZoom : Math.max(startZoom, requestedZoom),
    ));
    const startedAt = performance.now();
    const animationDuration = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? 0
      : duration;
    const animate = (now) => {
      const progress = animationDuration > 0 ? Math.min(1, (now - startedAt) / animationDuration) : 1;
      const eased = easing === "in-out"
        ? progress * progress * (3 - 2 * progress)
        : 1 - (1 - progress) ** 3;
      paper.view.center = startCenter.add(targetCenter.subtract(startCenter).multiply(eased));
      paper.view.zoom = startZoom + (targetZoom - startZoom) * eased;
      constrainView();
      paper.view.update();
      notifyViewChange();
      onFrame?.({ progress, eased });
      if (progress < 1) {
        focusAnimationFrame = requestAnimationFrame(animate);
      } else {
        focusAnimationFrame = null;
        onComplete?.();
      }
    };
    focusAnimationFrame = requestAnimationFrame(animate);
  };
  const panByViewDelta = (delta) => {
    stopCameraAnimations();
    paper.view.center = paper.view.center.subtract(delta.divide(paper.view.zoom));
    constrainView();
    paper.view.update();
    notifyViewChange();
  };
  const zoomAtViewPoint = (factor, viewPoint) => {
    stopCameraAnimations();
    const previousProjectPoint = paper.view.viewToProject(viewPoint);
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, paper.view.zoom * factor));
    if (nextZoom === paper.view.zoom) return;
    paper.view.zoom = nextZoom;
    const nextProjectPoint = paper.view.viewToProject(viewPoint);
    paper.view.center = paper.view.center.add(previousProjectPoint.subtract(nextProjectPoint));
    constrainView();
    paper.view.update();
    notifyViewChange();
  };
  return {
    fit,
    focus,
    panByViewDelta,
    panToProjectPoint: (point, { duration = 360 } = {}) => focus(point, {
      zoom: paper.view.zoom,
      duration,
      exactZoom: true,
    }),
    stopFocus,
    zoom,
    zoomAtViewPoint,
  };
}
