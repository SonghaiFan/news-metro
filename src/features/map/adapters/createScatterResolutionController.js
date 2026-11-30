import paper from "paper";
import { clampResolution, coupledZoomFactor } from "@/lib/context/frameResolution";
import {
  enableMouseWheelZoom,
  stopMetroCameraAnimations,
  subscribeMetroViewChange,
  zoomMetroMap,
  zoomMetroMapAtViewPoint,
} from "@/lib/map/metroflowView";

/** Owns resolution state and its coupling to ordinary camera zoom. */
export function createScatterResolutionController({
  canvas,
  clearDraftSelection,
  getCropController,
  getDraw,
  getFrameController,
  getLabelLayout,
  getRestyleForCameraZoom,
  initialResolutionZoom,
  keepResolutionStable,
  onFrameEditRef,
  readOnlyPreview,
  resolutionControlsRef,
  resolutionZoomEnabledRef,
  resolutionZoomRef,
  setPerformanceLabelsVisible,
  setResolutionRef,
}) {
  let resolutionZoom = initialResolutionZoom;
  let resolutionRatio = null;
  let renderedZoomBucket = null;
  let renderedResolutionZoom = null;
  let wheelInteracting = false;
  let gestureProjectBounds = null;

  const currentZoom = () => resolutionZoom ?? paper.view.zoom;
  const geometryZoom = () => Math.max(0.1, currentZoom());
  const zoomBucket = () => Math.round(
    Math.log(Math.max(0.1, currentZoom())) / Math.log(1.12),
  );
  const setZoom = (value) => { resolutionZoom = value; };
  const setRatio = (value) => { resolutionRatio = value; };
  const rememberRenderedZoom = () => {
    renderedZoomBucket = zoomBucket();
    renderedResolutionZoom = currentZoom();
  };
  const redraw = (labels = !wheelInteracting) => getDraw()({ labels });

  const handleViewChange = () => {
    if (!keepResolutionStable && !readOnlyPreview) {
      resolutionZoom = Math.max(0.1, Math.min(12, paper.view.zoom * (resolutionRatio ?? 1)));
    }
    const exactResolutionChanged = Math.abs(
      (renderedResolutionZoom ?? -1) - currentZoom(),
    ) > 1e-6;
    const topologyChanged = readOnlyPreview
      ? exactResolutionChanged
      : renderedZoomBucket !== zoomBucket();
    if (topologyChanged) {
      if (!keepResolutionStable) clearDraftSelection();
      redraw();
      return;
    }
    getRestyleForCameraZoom()();
    getFrameController().refresh();
    if (!wheelInteracting) {
      getLabelLayout().layout();
      paper.view.update();
    }
  };

  const multiplyZoom = (factor) => {
    if (keepResolutionStable || !Number.isFinite(factor) || factor <= 0) return;
    resolutionZoom = Math.max(0.1, Math.min(12, currentZoom() * factor));
  };
  const wantsResolutionZoom = (event) => readOnlyPreview
    && !resolutionControlsRef.current.disabled
    && (resolutionZoomEnabledRef.current || event?.altKey);
  const prepareZoom = (factor, isCoupled, anchor, modifierActive = false) => {
    if (!isCoupled) return factor;
    if (keepResolutionStable) {
      resolutionControlsRef.current.onResolutionRequest?.({ factor, anchor, modifierActive });
      return 1;
    }
    return coupledZoomFactor(paper.view.zoom, currentZoom(), factor);
  };
  const changeZoom = (factor, isCoupled = false, anchor = null, modifierActive = false) => {
    const cropController = getCropController();
    cropController.cancelRecenter();
    const projectBounds = cropController.currentProjectBounds();
    const previousZoom = paper.view.zoom;
    const nextFactor = prepareZoom(factor, isCoupled, anchor, modifierActive);
    if (nextFactor === 1) return;
    if (isCoupled) {
      onFrameEditRef.current?.();
      resolutionControlsRef.current.onResolutionEdit?.();
    }
    if (anchor) {
      zoomMetroMapAtViewPoint(nextFactor, new paper.Point(
        anchor.x * paper.view.viewSize.width,
        anchor.y * paper.view.viewSize.height,
      ));
    } else {
      zoomMetroMap(nextFactor);
    }
    if (isCoupled) multiplyZoom(paper.view.zoom / previousZoom);
    handleViewChange();
    resolutionRatio = currentZoom() / Math.max(0.1, paper.view.zoom);
    if (projectBounds) cropController.syncToProjectBounds(projectBounds);
  };
  const setExactZoom = (value) => {
    if (keepResolutionStable || !Number.isFinite(value)) return;
    const nextZoom = clampResolution(value);
    if (Math.abs(nextZoom - currentZoom()) < 1e-6) return;
    stopMetroCameraAnimations();
    getCropController().cancelRecenter();
    onFrameEditRef.current?.();
    resolutionControlsRef.current.onResolutionEdit?.();
    resolutionZoom = nextZoom;
    resolutionRatio = resolutionZoom / paper.view.zoom;
    handleViewChange();
  };

  const attach = () => {
    resolutionZoomRef.current = changeZoom;
    setResolutionRef.current = setExactZoom;
    const unsubscribe = subscribeMetroViewChange(handleViewChange);
    const disableWheel = enableMouseWheelZoom(canvas, {
      onInteractionStart: () => {
        if (wheelInteracting) return;
        wheelInteracting = true;
        if (readOnlyPreview) gestureProjectBounds = getCropController().currentProjectBounds();
        setPerformanceLabelsVisible(false);
      },
      onInteractionEnd: () => {
        wheelInteracting = false;
        gestureProjectBounds = null;
        redraw(true);
      },
      beforeZoom: readOnlyPreview ? (factor, event) => {
        const bounds = canvas.getBoundingClientRect();
        return prepareZoom(factor, wantsResolutionZoom(event), {
          x: (event.clientX - bounds.left) / bounds.width,
          y: (event.clientY - bounds.top) / bounds.height,
        }, event.altKey);
      } : undefined,
      onZoom: readOnlyPreview ? (factor, event) => {
        if (wantsResolutionZoom(event) && !keepResolutionStable && factor !== 1) {
          onFrameEditRef.current?.();
          resolutionControlsRef.current.onResolutionEdit?.();
          multiplyZoom(factor);
          resolutionRatio = currentZoom() / paper.view.zoom;
        }
        handleViewChange();
        if (gestureProjectBounds) getCropController().syncToProjectBounds(gestureProjectBounds);
      } : undefined,
    });
    return () => {
      resolutionZoomRef.current = null;
      setResolutionRef.current = null;
      unsubscribe();
      disableWheel();
    };
  };

  return {
    attach,
    currentZoom,
    geometryZoom,
    isWheelInteracting: () => wheelInteracting,
    rememberRenderedZoom,
    setRatio,
    setZoom,
  };
}
