import paper from "paper";
import {
  constrainMetroViewToFrame,
  focusMetroMapOnProjectPoint,
  notifyMetroViewChange,
  resizePaperCanvas,
  restoreMetroViewAfterResize,
  setMetroFrameViewport,
  stopMetroCameraAnimations,
} from "@/lib/map/metroflowView";

/** Owns scatter-canvas sizing and camera restoration across layout changes. */
export function createScatterResizeController({
  canvas,
  clearDraftSelection,
  cropController,
  draw,
  fitRef,
  getResolutionZoom,
  initialScopeViewRef,
  initialViewRef,
  keepResolutionStable,
  lockedResolutionZoom,
  lockedViewport,
  outgoingCamera,
  preserveEditorCamera,
  readOnlyPreview,
  resolutionLocked,
  routeDrawingRef,
  safeAreaRef,
  setResolutionRatio,
  setResolutionZoom,
  verticalTime,
}) {
  let initialized = false;
  let resizeFrame = null;
  let safeAreaFrame = null;
  let safeAreaSize = null;

  const commitResolution = (value) => {
    setResolutionZoom(value);
    setResolutionRatio(value / Math.max(0.1, paper.view.zoom));
  };

  const fit = () => {
    stopMetroCameraAnimations();
    resizePaperCanvas(canvas);
    const contentWidth = verticalTime ? 910 : 1780;
    const contentHeight = verticalTime ? 1780 : 910;
    const zoom = Math.max(0.1, Math.min(
      Math.max(120, canvas.width - 80) / contentWidth,
      Math.max(120, canvas.height - 80) / contentHeight,
    ));
    paper.view.zoom = zoom;
    paper.view.center = verticalTime
      ? new paper.Point(445, 890)
      : new paper.Point(890, 455);
    constrainMetroViewToFrame();
    if (readOnlyPreview && !Number.isFinite(getResolutionZoom())) {
      commitResolution(paper.view.zoom);
    } else if (!readOnlyPreview && !keepResolutionStable) {
      clearDraftSelection();
      commitResolution(paper.view.zoom);
    }
    draw({ labels: true });
    cropController.scheduleArticleFit();
    notifyMetroViewChange();
  };

  const restoreInitialView = (rememberedView) => {
    stopMetroCameraAnimations();
    resizePaperCanvas(canvas);
    const frameProjectBounds = cropController.savedProjectBounds(
      initialScopeViewRef.current,
      { left: 0, top: 0, right: 1, bottom: 1 },
    ) ?? cropController.savedProjectBounds(rememberedView);
    const targetCenter = preserveEditorCamera && outgoingCamera
      ? outgoingCamera.center
      : new paper.Point(rememberedView.center.x, rememberedView.center.y);
    paper.view.center = outgoingCamera?.center ?? targetCenter;
    paper.view.zoom = outgoingCamera?.zoom ?? rememberedView.zoom;
    if (lockedViewport?.center && Number.isFinite(lockedViewport.zoom)) {
      setMetroFrameViewport(lockedViewport, { preserveCamera: true });
    }
    commitResolution(lockedResolutionZoom ?? rememberedView.resolutionZoom ?? rememberedView.zoom);
    draw({ labels: true });
    cropController.scheduleArticleFit();
    notifyMetroViewChange();
    const targetZoom = readOnlyPreview && !resolutionLocked && !preserveEditorCamera
      ? getResolutionZoom()
      : preserveEditorCamera && outgoingCamera ? outgoingCamera.zoom : rememberedView.zoom;
    if (!outgoingCamera && Math.abs(paper.view.zoom - targetZoom) <= 1e-6) return;
    focusMetroMapOnProjectPoint(targetCenter, {
      zoom: targetZoom,
      exactZoom: true,
      duration: 520,
      easing: "in-out",
      onFrame: frameProjectBounds
        ? () => cropController.syncToProjectBounds(frameProjectBounds)
        : null,
      onComplete: () => {
        if (frameProjectBounds) cropController.syncToProjectBounds(frameProjectBounds);
        commitResolution(getResolutionZoom());
        draw({ labels: true });
        cropController.scheduleArticleFit();
        notifyMetroViewChange();
      },
    });
  };

  const resize = () => {
    if (!initialized) {
      initialized = true;
      const rememberedView = initialViewRef.current;
      if (rememberedView?.center && Number.isFinite(rememberedView.zoom)) {
        restoreInitialView(rememberedView);
      } else {
        fit();
        if (lockedViewport?.center && Number.isFinite(lockedViewport.zoom)) {
          setMetroFrameViewport(lockedViewport);
        }
      }
      return;
    }
    const preservedView = {
      center: paper.view.center.clone(),
      zoom: paper.view.zoom,
      resolutionZoom: getResolutionZoom(),
      size: { width: paper.view.viewSize.width, height: paper.view.viewSize.height },
    };
    const preservedFrameBounds = readOnlyPreview
      ? cropController.currentProjectBounds()
      : null;
    resizePaperCanvas(canvas);
    if (readOnlyPreview) {
      paper.view.center = preservedView.center;
      paper.view.zoom = preservedView.zoom;
      if (preservedFrameBounds) cropController.syncToProjectBounds(preservedFrameBounds);
    } else {
      restoreMetroViewAfterResize(preservedView, preservedView.size);
    }
    if (readOnlyPreview && Number.isFinite(preservedView.resolutionZoom)) {
      commitResolution(preservedView.resolutionZoom);
    }
    constrainMetroViewToFrame();
    draw({ labels: true });
    cropController.scheduleArticleFit();
    notifyMetroViewChange();
  };

  const canvasObserver = new ResizeObserver(() => {
    if (resizeFrame !== null) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      resize();
    });
  });
  canvasObserver.observe(canvas.parentElement);

  const safeAreaObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
    if (safeAreaFrame !== null) return;
    safeAreaFrame = requestAnimationFrame(() => {
      safeAreaFrame = null;
      const box = safeAreaRef.current?.getBoundingClientRect();
      if (!box) return;
      const nextSize = { width: Math.round(box.width), height: Math.round(box.height) };
      const previousSize = safeAreaSize;
      safeAreaSize = nextSize;
      if (!previousSize) return;
      const hasChanged = Math.abs(previousSize.width - nextSize.width) >= 2
        || Math.abs(previousSize.height - nextSize.height) >= 2;
      if (hasChanged && !readOnlyPreview && !routeDrawingRef.current && !lockedViewport) fit();
    });
  });
  if (safeAreaObserver && safeAreaRef.current) safeAreaObserver.observe(safeAreaRef.current);
  fitRef.current = readOnlyPreview ? null : fit;

  return {
    destroy() {
      fitRef.current = null;
      canvasObserver.disconnect();
      safeAreaObserver?.disconnect();
      if (safeAreaFrame !== null) cancelAnimationFrame(safeAreaFrame);
      if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
    },
    resize,
  };
}
