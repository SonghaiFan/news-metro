import { presentationScopeBounds } from "./presentationScopeBounds.js";
import { readPresentationView } from "./presentationViewState.js";
import { cameraFollowingPage } from "./presentationCamera.js";
import paper from "paper";
import {
  findMetroFocusStations,
  findMetroTravelRoute,
  invalidateMetroTravelGraph,
} from "./travelRoute.js";
import { createMetroFrameViewport } from "./metroFrameViewport.js";
import {
  prepareMetroTrackReveal,
  startMetroTrackRevealAnimation,
  stopMetroTrackRevealAnimation,
} from "./metroTrackReveal.js";
import { findMetroMapHit } from "./metroMapHitTesting.js";
import {
  clearMetroMapHover,
  highlightPaperItems,
} from "./metroHoverEffects.js";
import { highlightMetroMap as applyMetroMapHighlight } from "./metroMapHighlight.js";
import { createMetroCameraNavigation } from "./metroCameraNavigation.js";
import {
  enableMouseWheelZoom as enableCanvasMouseWheelZoom,
  pointerViewPoint,
  setCanvasCursor,
} from "./metroCanvasInput.js";
import { createMetroTravelAnimation } from "./metroTravelAnimation.js";

export { findMetroFocusStations, findMetroTravelRoute, invalidateMetroTravelGraph };
export {
  prepareMetroTrackReveal,
  startMetroTrackRevealAnimation,
  stopMetroTrackRevealAnimation,
};
export { findMetroMapHit };
export { clearMetroMapHover, highlightPaperItems };
export { pointerViewPoint, setCanvasCursor };

const viewChangeListeners = new Set();
let viewChangeFrame = null;
let pendingViewChange = null;
const metroFrameViewport = createMetroFrameViewport({
  notifyViewChange: (change) => notifyMetroViewChange(change),
});
const metroCameraNavigation = createMetroCameraNavigation({
  constrainView: () => applyFrameViewportConstraint(),
  notifyViewChange: (change) => notifyMetroViewChange(change),
  stopCameraAnimations: () => stopMetroCameraAnimations(),
});
const metroTravelAnimation = createMetroTravelAnimation({
  constrainView: () => applyFrameViewportConstraint(),
  notifyViewChange: (change) => notifyMetroViewChange(change),
  stopFocusAnimation: () => stopMetroFocusAnimation(),
  stopTrackRevealAnimation: (reason) => stopMetroTrackRevealAnimation(reason),
});

function applyFrameViewportConstraint() {
  metroFrameViewport.constrain();
}

export function constrainMetroViewToFrame() {
  applyFrameViewportConstraint();
}

export function metroFrameViewportScreenRect() {
  return metroFrameViewport.screenRect();
}

export function setMetroFrameViewport(
  camera,
  { preserveCamera = false } = {},
) {
  metroFrameViewport.set(camera, { preserveCamera });
}

export function clearMetroFrameViewport() {
  metroFrameViewport.clear();
}

export function stopMetroFocusAnimation() {
  metroCameraNavigation.stopFocus();
}

export function isMetroTravelAnimating() {
  return metroTravelAnimation.isAnimating();
}

export function stopMetroTravelAnimation(reason = "cancelled") {
  metroTravelAnimation.stop(reason);
}

export function stopMetroCameraAnimations() {
  stopMetroFocusAnimation();
  stopMetroTravelAnimation();
}

export function hideMetroCurrentPosition() {
  metroTravelAnimation.hideCurrentPosition();
}

export function clearMetroCurrentPosition() {
  metroTravelAnimation.clearCurrentPosition();
}

export function restoreMetroCurrentPosition() {
  metroTravelAnimation.restoreCurrentPosition();
}

export function setMetroCurrentPosition(target) {
  metroTravelAnimation.setCurrentPosition(target);
}

export function startMetroTravelAnimation(route, { onArrive, followCamera = true } = {}) {
  return metroTravelAnimation.start(route, { onArrive, followCamera });
}

export function syncMetroCanvasGrid(canvas, layoutGrid = null) {
  const surface = canvas?.parentElement;
  if (!surface || !paper.view) return;

  const zoom = paper.view.zoom;
  const gridStep = Number.isFinite(layoutGrid?.step) ? layoutGrid.step : 22;
  let screenStep = gridStep * zoom;
  while (screenStep < 12) screenStep *= 2;
  while (screenStep > 64) screenStep /= 2;

  const origin = paper.view.projectToView(new paper.Point(
    layoutGrid?.origin?.x ?? 0,
    layoutGrid?.origin?.y ?? 0,
  ));
  surface.style.setProperty("--map-grid-size", `${screenStep}px`);
  surface.style.setProperty("--map-grid-x", `${origin.x - 1}px`);
  surface.style.setProperty("--map-grid-y", `${origin.y - 1}px`);
}

export function notifyMetroViewChange(change = null) {
  pendingViewChange = change;
  if (viewChangeFrame !== null) return;
  viewChangeFrame = requestAnimationFrame(() => {
    viewChangeFrame = null;
    const currentChange = pendingViewChange;
    pendingViewChange = null;
    viewChangeListeners.forEach((listener) => listener(currentChange));
  });
}

export function subscribeMetroViewChange(listener) {
  viewChangeListeners.add(listener);
  return () => {
    viewChangeListeners.delete(listener);
  };
}

export function resizePaperCanvas(canvas) {
  const box = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(box.width));
  canvas.height = Math.max(1, Math.floor(box.height));
  paper.view.viewSize = new paper.Size(canvas.width, canvas.height);
  applyFrameViewportConstraint();
  notifyMetroViewChange();
}

export function restoreMetroViewAfterResize(camera, previousSize) {
  metroFrameViewport.restore(camera, previousSize);
}

export function fitMetroMapInView({
  padding,
  bottomPadding,
  maxZoom,
  duration,
  onComplete,
} = {}) {
  // Reveal animations may temporarily hide labels. Fit the complete rendered map.
  stopMetroTrackRevealAnimation("fit-map");
  const presentation = readPresentationView(paper.view?.element);
  const viewport = presentation?.viewport ?? null;
  const bounds = presentation?.scopeArticleIds
    ? presentationScopeBounds(presentation.mapModel, presentation.scopeArticleIds) : null;
  metroCameraNavigation.fit({ padding, bottomPadding, maxZoom, viewport, duration, onComplete, bounds });
}

/** Compose a page gesture into the sole runtime camera. */
export function transformMetroMapWithPage(previous, next) {
  if (!paper.view) return;
  const camera = cameraFollowingPage(paper.view, paper.view.viewSize, previous, next);
  paper.view.zoom = camera.zoom;
  paper.view.center = new paper.Point(camera.center.x, camera.center.y);
  paper.view.update();
  notifyMetroViewChange();
}

export function zoomMetroMap(factor) {
  const presentation = readPresentationView(paper.view?.element);
  if (presentation) {
    const { viewport } = presentation;
    metroCameraNavigation.zoomAtViewPoint(factor, new paper.Point(
      viewport.left + viewport.width / 2, viewport.top + viewport.height / 2,
    ));
  } else {
    metroCameraNavigation.zoom(factor);
  }
}

export function focusMetroMapOnProjectPoint(
  point,
  {
    zoom = 1.35,
    duration = 320,
    exactZoom = false,
    easing = "out",
    onFrame = null,
    onComplete = null,
  } = {},
) {
  metroCameraNavigation.focus(point, {
    zoom,
    duration,
    exactZoom,
    easing,
    onFrame,
    onComplete,
  });
}

export function panMetroMapToProjectPoint(
  point,
  { duration = 360 } = {},
) {
  metroCameraNavigation.panToProjectPoint(point, { duration });
}

export function panMetroMapByViewDelta(delta) {
  metroCameraNavigation.panByViewDelta(delta);
}

export function zoomMetroMapAtViewPoint(factor, viewPoint) {
  metroCameraNavigation.zoomAtViewPoint(factor, viewPoint);
}

export function enableMouseWheelZoom(
  canvas,
  options = {},
) {
  return enableCanvasMouseWheelZoom(canvas, zoomMetroMapAtViewPoint, options);
}

export function highlightMetroMap(map, focus) {
  applyMetroMapHighlight(map, focus, {
    bringForeground: () => metroTravelAnimation.bringMarkersToFront(),
  });
}
