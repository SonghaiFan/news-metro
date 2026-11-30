import paper from "paper";
import {
  fitMetroMapInView,
  focusMetroMapOnProjectPoint,
  notifyMetroViewChange,
  prepareMetroTrackReveal,
  resizePaperCanvas,
  restoreMetroViewAfterResize,
  setMetroFrameViewport,
  startMetroTrackRevealAnimation,
} from "@/lib/map/metroflowView";
import { CAMERA_MOTION_MS } from "@/components/ui/motion";

export function createNarrativeResizeController({
  app,
  canvas,
  initialView,
  lockedViewport,
  onReady,
  outgoingCamera,
  redraw,
  revealTrackIds,
}) {
  let initialized = false;
  let readyAnnounced = false;
  let revealComplete = !revealTrackIds.length;
  let revealStartFrame = null;
  let revealSettleFrame = null;
  const cancelScheduledReveal = () => {
    if (revealStartFrame !== null) cancelAnimationFrame(revealStartFrame);
    if (revealSettleFrame !== null) cancelAnimationFrame(revealSettleFrame);
    revealStartFrame = null;
    revealSettleFrame = null;
  };
  const scheduleTrackReveal = () => {
    if (revealComplete) return;
    cancelScheduledReveal();
    revealStartFrame = requestAnimationFrame(() => {
      revealStartFrame = null;
      revealSettleFrame = requestAnimationFrame(() => {
        revealSettleFrame = null;
        startMetroTrackRevealAnimation(app.map, revealTrackIds, {
          onComplete: () => { revealComplete = true; },
        });
      });
    });
  };
  const restoreInitialCamera = () => {
    if (outgoingCamera) {
      paper.view.center = outgoingCamera.center;
      paper.view.zoom = outgoingCamera.zoom;
      paper.view.update();
      notifyMetroViewChange();
    } else if (initialView?.center && Number.isFinite(initialView.zoom)) {
      paper.view.center = new paper.Point(initialView.center.x, initialView.center.y);
      paper.view.zoom = initialView.zoom;
      paper.view.update();
      notifyMetroViewChange();
    } else {
      fitMetroMapInView();
    }
    if (lockedViewport?.center && Number.isFinite(lockedViewport.zoom)) {
      setMetroFrameViewport(lockedViewport, {
        preserveCamera: Boolean(outgoingCamera || initialView?.center),
      });
    }
    const cameraAlreadyMatches = outgoingCamera && initialView?.center
      && Math.abs(outgoingCamera.center.x - initialView.center.x) < 1e-6
      && Math.abs(outgoingCamera.center.y - initialView.center.y) < 1e-6
      && Math.abs(outgoingCamera.zoom - initialView.zoom) < 1e-6;
    if (outgoingCamera && initialView?.center && Number.isFinite(initialView.zoom) && !cameraAlreadyMatches) {
      focusMetroMapOnProjectPoint(initialView.center, {
        zoom: initialView.zoom,
        exactZoom: true,
        duration: CAMERA_MOTION_MS,
        easing: "in-out",
      });
    }
  };
  const resize = () => {
    const bounds = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(bounds.width));
    const height = Math.max(1, Math.floor(bounds.height));
    if (initialized && canvas.width === width && canvas.height === height) return;
    const preservedView = initialized
      ? { center: paper.view.center.clone(), zoom: paper.view.zoom, size: { ...paper.view.viewSize } }
      : null;
    resizePaperCanvas(canvas);
    if (preservedView) restoreMetroViewAfterResize(preservedView, preservedView.size);
    redraw();
    if (!revealComplete) prepareMetroTrackReveal(app.map, revealTrackIds);
    if (!initialized) {
      initialized = true;
      restoreInitialCamera();
    }
    scheduleTrackReveal();
    if (!readyAnnounced) {
      readyAnnounced = true;
      requestAnimationFrame(onReady);
    }
  };

  return { dispose: cancelScheduledReveal, resize };
}
