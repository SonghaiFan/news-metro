import { createScatterCropController } from "@/features/map/adapters/createScatterCropController";
import { createScatterFrameController } from "@/features/map/adapters/createScatterFrameController";
import { createScatterHoverController } from "@/features/map/adapters/createScatterHoverController";
import { createScatterInputController } from "@/features/map/adapters/createScatterInputController";
import { createScatterRenderer } from "@/features/map/adapters/createScatterRenderer";
import { createScatterResizeController } from "@/features/map/adapters/createScatterResizeController";
import { createScatterResolutionController } from "@/features/map/adapters/createScatterResolutionController";
import { setCanvasCursor } from "@/lib/map/metroflowView";

/** Composes focused Paper adapters for one mounted scatter canvas. */
export function createScatterCanvasRuntime({ canvas, config, controller, outgoingCamera }) {
  const {
    actions: { setDraftCount, setEnvelope, setInitialCropReady, setPathMessage, setVisibleCount },
    refs,
  } = controller;
  const {
    articles, contextOtherArticleIds, contextScopeMemberships, eligibleStationIds,
    existingTrackCount, fitInitialCropToArticles, lockedResolutionZoom, lockedStations,
    lockedViewport, layoutGrid, preserveEditorCamera, readOnlyPreview, resolutionLocked,
    verticalTime,
  } = config;
  const keepResolutionStable = resolutionLocked
    || (!readOnlyPreview && existingTrackCount > 0);
  const clearDraftSelection = () => {
    if (!refs.draftStationIdsRef.current.size) return;
    refs.draftStationIdsRef.current.clear();
    refs.draftStationOrderRef.current = [];
    setDraftCount(0);
    setPathMessage("");
    refs.onFrameSelectionChangeRef.current?.({ articleCount: 0, stationCount: 0 });
  };
  const resolutionController = createScatterResolutionController({
    canvas,
    clearDraftSelection,
    getCropController: () => cropController,
    getDraw: () => renderer.draw,
    getFrameController: () => frameController,
    getLabelLayout: () => renderer.labelLayout,
    getRestyleForCameraZoom: () => renderer.restyleForCameraZoom,
    initialResolutionZoom: lockedResolutionZoom
      ?? refs.initialViewRef.current?.resolutionZoom
      ?? refs.initialViewRef.current?.zoom
      ?? null,
    keepResolutionStable,
    onFrameEditRef: refs.onFrameEditRef,
    readOnlyPreview,
    resolutionControlsRef: refs.resolutionControlsRef,
    resolutionZoomEnabledRef: refs.resolutionZoomEnabledRef,
    resolutionZoomRef: refs.resolutionZoomRef,
    setPerformanceLabelsVisible: (isVisible) => renderer.setPerformanceLabelsVisible(isVisible),
    setResolutionRef: refs.setResolutionRef,
  });
  const renderer = createScatterRenderer({
    canvas,
    contextScopeMemberships,
    draftStationIdsRef: refs.draftStationIdsRef,
    eligibleStationIds,
    externalHoverArticleRef: refs.externalHoverArticleRef,
    getFrameController: () => frameController,
    getHoverController: () => hoverController,
    hoverStationRef: refs.hoverStationRef,
    latestArticleByIdRef: refs.latestArticleByIdRef,
    layoutGrid,
    lockedStations,
    nodesRef: refs.nodesRef,
    readOnlyPreview,
    resolutionController,
    selectedRef: refs.selectedRef,
    selectedScopeRef: refs.selectedScopeRef,
    selectedStationRef: refs.selectedStationRef,
    updateAxes: (...args) => refs.updateAxesRef.current?.(...args),
    verticalTime,
  });
  const hoverController = createScatterHoverController({
    canvas,
    enforceLayerOrder: renderer.enforceLayerOrder,
    getGeometryZoom: resolutionController.geometryZoom,
    getStationVisuals: renderer.getStationVisuals,
    hoverStationRef: refs.hoverStationRef,
    labelLayout: renderer.labelLayout,
    onHoverArticlesRef: refs.onHoverArticlesRef,
  });
  const frameController = createScatterFrameController({
    articles,
    canvas,
    contextOtherArticleIds,
    cropFrameRef: refs.cropFrameRef,
    cropRootRef: refs.cropRootRef,
    frameCommitActiveRef: refs.frameCommitActiveRef,
    frameRef: refs.frameRef,
    getResolution: renderer.getResolution,
    getResolutionZoom: resolutionController.currentZoom,
    nodesRef: refs.nodesRef,
    onFrameStateChangeRef: refs.onFrameStateChangeRef,
    onViewChangeRef: refs.onViewChangeRef,
    readOnlyPreview,
    selectedScopeRef: refs.selectedScopeRef,
    setEnvelope,
    setVisibleCount,
    verticalTime,
  });
  const cropController = createScatterCropController({
    cropChangeRef: refs.cropChangeRef,
    cropControlRef: refs.cropControlRef,
    cropEditedRef: refs.cropEditedRef,
    cropFrameRef: refs.cropFrameRef,
    cropRootRef: refs.cropRootRef,
    fitInitialCropToArticles,
    frameController,
    frameIdleRecenterRef: refs.frameIdleRecenterRef,
    frameRef: refs.frameRef,
    nodesRef: refs.nodesRef,
    onFrameEditRef: refs.onFrameEditRef,
    readOnlyPreview,
    selectedScopeRef: refs.selectedScopeRef,
    setInitialCropReady,
  });
  refs.renderRef.current = {
    redraw: () => renderer.draw({ labels: !resolutionController.isWheelInteracting() }),
    setExternalHover: (articleId) => {
      refs.externalHoverArticleRef.current = articleId;
      hoverController.apply();
    },
  };
  const resizeController = createScatterResizeController({
    canvas, clearDraftSelection, cropController, draw: renderer.draw, outgoingCamera,
    fitRef: refs.fitRef, getResolutionZoom: resolutionController.currentZoom,
    initialScopeViewRef: refs.initialScopeViewRef, initialViewRef: refs.initialViewRef,
    keepResolutionStable, lockedResolutionZoom, lockedViewport, preserveEditorCamera,
    readOnlyPreview, resolutionLocked, routeDrawingRef: refs.routeDrawingRef,
    safeAreaRef: refs.safeAreaRef, setResolutionRatio: resolutionController.setRatio,
    setResolutionZoom: resolutionController.setZoom, verticalTime,
  });
  const detachResolutionController = resolutionController.attach();
  resizeController.resize();
  setCanvasCursor(canvas, "pan");
  const inputController = createScatterInputController({
    canvas,
    draftStationIdsRef: refs.draftStationIdsRef,
    draftStationOrderRef: refs.draftStationOrderRef,
    eligibleStationIds,
    getGeometryZoom: resolutionController.geometryZoom,
    getResolution: renderer.getResolution,
    hoverController,
    labelLayout: renderer.labelLayout,
    latestArticleByIdRef: refs.latestArticleByIdRef,
    onFrameSelectionChangeRef: refs.onFrameSelectionChangeRef,
    onOpenRef: refs.onOpenRef,
    onSelectRef: refs.onSelectRef,
    removeLastDraftStationRef: refs.removeLastDraftStationRef,
    routeDrawingRef: refs.routeDrawingRef,
    selectedStationRef: refs.selectedStationRef,
    setDraftCount,
    setPathMessage,
    styleStation: renderer.styleStation,
  });
  inputController.attach();

  return () => {
    refs.renderRef.current = null;
    cropController.destroy();
    resizeController.destroy();
    inputController.destroy();
    detachResolutionController();
  };
}
