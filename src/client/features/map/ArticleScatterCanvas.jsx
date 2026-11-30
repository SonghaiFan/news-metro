import { useScatterCanvasController } from "@/features/map/hooks/useScatterCanvasController";
import { useScatterCanvasRuntime } from "@/features/map/hooks/useScatterCanvasRuntime";
import { useRouteDraftControls } from "@/features/map/hooks/useRouteDraftControls";
import { useFrameTemplateApplication } from "@/features/map/hooks/useFrameTemplateApplication";
import { useScatterToolbarActions } from "@/features/map/hooks/useScatterToolbarActions";
import { useScopeLasso } from "@/features/map/hooks/useScopeLasso";
import { ScatterCanvasToolbar } from "@/features/map/components/ScatterCanvasToolbar";
import { ScatterCanvasOverlays } from "@/features/map/components/ScatterCanvasOverlays";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { canvasActionCue } from "@/lib/workflow/stageGuidance.js";
import { DEFAULT_CROP_FRAME } from "@/lib/map/cropFrame.js";

export function ArticleScatterCanvas({
  articles,
  nodes,
  selectedId,
  hoveredId,
  onSelect,
  onOpen,
  onHoverArticles,
  onFindPath,
  onApplyFrameTemplate,
  onCancelAddTrack,
  initialView = null,
  initialScopeView = null,
  lockedViewport = null,
  onViewChange = null,
  existingTrackCount = 0,
  frameSemantic,
  updateAxes,
  toolbarHost,
  readOnlyPreview = false,
  resolutionZoomEnabled = false,
  resolutionEditingDisabled = false,
  onResolutionZoomChange,
  resolutionRequest,
  onResolutionRequest,
  onResolutionApplied,
  onResolutionEdit,
  routeDrawing = false,
  initialDraftStationIds = [],
  eligibleStationIds = null,
  scopeSelectionEnabled = true,
  initialLassoActive = false,
  contextOtherArticleIds = [],
  contextScopeMemberships = [],
  savedContextEnvelope = null,
  preserveEditorCamera = false,
  templateRequest = null,
  onTemplateStateChange = null,
  onTemplateApplied = null,
  onDraftCountChange = null,
  resolutionLocked = false,
  lockedResolutionZoom = null,
  layoutGrid = null,
  lockedStations = null,
  initialCropFrame = DEFAULT_CROP_FRAME,
  initialSelectedArticleIds = null,
  fitInitialCropToArticles = false,
  onFrameStateChange = null,
  onFrameEdit = null,
  onFrameSelectionChange = null,
  verticalTime = false,
  frameResolutionLabel = "Overview",
  frameAggregationRate = 0,
  axisGuideRef = null,
  externalCanvasRef = null,
  overlayHost = null,
}) {
  const controller = useScatterCanvasController({
    articles, externalCanvasRef, fitInitialCropToArticles, hoveredId, initialCropFrame,
    initialDraftStationIds, initialLassoActive, initialScopeView, initialSelectedArticleIds,
    initialView, onDraftCountChange, onFrameEdit, onFrameSelectionChange, onFrameStateChange,
    onHoverArticles, onOpen, onResolutionEdit, onResolutionRequest, onSelect, onViewChange,
    readOnlyPreview, resolutionEditingDisabled, resolutionZoomEnabled, routeDrawing, selectedId,
    updateAxes,
  });
  const {
    appliedResolutionRequestRef, canvasRef, cropEditedRef, draftStationOrderRef, fitRef,
    frameCommitActiveRef, frameRef, removeLastDraftStationRef, renderRef,
    resolutionZoomRef, safeAreaRef, selectedScopeRef, setResolutionRef,
  } = controller.refs;
  const {
    setLassoActive, setPathMessage, setSelectedScopeCount, setSelectionShape,
  } = controller.actions;
  const {
    draftCount, envelope, initialCropReady, isOptionHeld, lassoActive, modifierLabel,
    pathMessage, selectedScopeCount, selectionShape, visibleCount,
  } = controller.state;
  const resolutionZoomActive = readOnlyPreview
    && !resolutionEditingDisabled
    && (resolutionZoomEnabled || isOptionHeld);

  useScatterCanvasRuntime(controller, {
    articles,
    contextOtherArticleIds,
    contextScopeMemberships,
    eligibleStationIds,
    existingTrackCount,
    externalCanvasRef,
    fitInitialCropToArticles,
    lockedResolutionZoom,
    layoutGrid,
    lockedStations,
    lockedViewport,
    nodes,
    preserveEditorCamera,
    readOnlyPreview,
    resolutionLocked,
    verticalTime,
  });

  useEffect(() => {
    renderRef.current?.redraw();
  }, [selectedId]);

  const { createTrack } = useRouteDraftControls({
    draftCount,
    draftStationOrderRef,
    existingTrackCount,
    frameRef,
    frameSemantic,
    onCancelAddTrack,
    onFindPath,
    readOnlyPreview,
    removeLastDraftStationRef,
    setPathMessage,
  });

  const { applyingTemplate } = useFrameTemplateApplication({
    frameCommitActiveRef,
    frameRef,
    initialCropReady,
    onApplyFrameTemplate,
    onTemplateApplied,
    onTemplateStateChange,
    setPathMessage,
    templateRequest,
    visibleCount,
  });

  useEffect(() => {
    if (!resolutionRequest || !initialCropReady || resolutionLocked || !readOnlyPreview
      || resolutionEditingDisabled || appliedResolutionRequestRef.current === resolutionRequest.id) return;
    appliedResolutionRequestRef.current = resolutionRequest.id;
    if (Number.isFinite(resolutionRequest.value)) setResolutionRef.current?.(resolutionRequest.value);
    else resolutionZoomRef.current?.(resolutionRequest.factor, true, resolutionRequest.anchor);
    onResolutionApplied?.(resolutionRequest.id);
  }, [resolutionRequest, initialCropReady, resolutionLocked, readOnlyPreview, resolutionEditingDisabled, onResolutionApplied]);

  const toolbarActions = useScatterToolbarActions({
    fitRef,
    onCancelAddTrack,
    onResolutionZoomChange,
    readOnlyPreview,
    removeLastDraftStationRef,
    resolutionEditingDisabled,
    resolutionZoomEnabled,
    resolutionZoomRef,
    setLassoActive,
    setSelectionShape,
  });
  const toolbar = <ScatterCanvasToolbar
    actions={{ ...toolbarActions, createTrack }}
    state={{
      draftCount,
      existingTrackCount,
      frameAggregationRate,
      frameResolutionLabel,
      lassoActive,
      modifierLabel,
      readOnlyPreview,
      resolutionEditingDisabled,
      resolutionZoomActive,
      scopeSelectionEnabled,
      selectedScopeCount,
      selectionShape,
      visibleCount,
    }}
  />;

  // Selective attention: during framing and drawing the eye is on the canvas,
  // so the next step is printed there rather than in the header or side panel.
  const actionCue = canvasActionCue({
    surface: readOnlyPreview ? "frame" : null,
    drawing: routeDrawing,
    draftCount,
    visibleStationCount: visibleCount,
    problem: applyingTemplate ? "" : pathMessage,
  });

  const { completeScopeLasso } = useScopeLasso({
    canvasRef,
    cropEditedRef,
    frameRef,
    onFrameEdit,
    renderRef,
    selectedScopeRef,
    setLassoActive,
    setPathMessage,
    setSelectedScopeCount,
  });
  const canvasOverlays = <ScatterCanvasOverlays
    actions={{
      cancelScopeLasso: () => setLassoActive(false),
      completeScopeLasso,
    }}
    state={{
      actionCue,
      axisGuideRef,
      envelope,
      lassoActive,
      readOnlyPreview,
      safeAreaRef,
      savedContextEnvelope,
      selectionShape,
    }}
  />;

  if (externalCanvasRef) return <>
    {toolbarHost ? createPortal(toolbar, toolbarHost) : toolbar}
    {overlayHost ? createPortal(canvasOverlays, overlayHost) : null}
  </>;

  return <div
    className={`article-node-compose${toolbarHost ? " toolbar-external" : ""}${lockedViewport ? " frame-locked" : ""}`}
  >
    {toolbarHost ? createPortal(toolbar, toolbarHost) : toolbar}
    <div className="metro-canvas-wrap">
      <canvas ref={canvasRef} aria-label="Article station map" />
      {canvasOverlays}
    </div>
  </div>;
}
