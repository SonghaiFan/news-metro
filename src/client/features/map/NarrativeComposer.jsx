import { NarrativeCanvasOverlays } from "@/features/map/components/NarrativeCanvasOverlays";
import { NarrativeToolbar } from "@/features/map/components/NarrativeToolbar";
import { createNarrativeMapRenderer } from "@/features/map/adapters/createNarrativeMapRenderer";
import { useNarrativeHistory } from "@/features/map/hooks/useNarrativeHistory";
import { useNarrativeFocus } from "@/features/map/hooks/useNarrativeFocus";
import { useNarrativeCallbacks } from "@/features/map/hooks/useNarrativeCallbacks";
import { useNarrativeSemanticFrame } from "@/features/map/hooks/useNarrativeSemanticFrame";
import { useNarrativeMapLifecycle } from "@/features/map/hooks/useNarrativeMapLifecycle";
import { useExploreRouteReveal } from "@/features/map/hooks/useExploreRouteReveal";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DEFAULT_DRAW_SETTINGS } from "@/metroflow/editor/constants";
import { hasRedo, hasUndo } from "@/metroflow/utils/revision";
import { fitMetroMapInView, highlightMetroMap, zoomMetroMap } from "@/lib/map/metroflowView";

/** React-native shell for MetroFlow's original Paper.js map model. */
export function NarrativeComposer({
  initialMap,
  editable = false,
  onEditableChange = null,
  focusNodeId = null,
  focusArticleId = null,
  focusStationId = null,
  focusRequestId = 0,
  focusShouldTravel = false,
  focusTravelTrackIds = [],
  onFocusChange,
  onOpenFocus,
  onHoverChange,
  onMapRelationsChange = null,
  onTravelArrive = null,
  initialView = null,
  lockedViewport = null,
  contextEnvelope = null,
  onViewChange = null,
  semanticVersion = null,
  onSemanticFrameChange = null,
  revealTrackIds = [],
  onReady = null,
  toolbarContext = null,
  canvasCue = null,
  toolbarAction = null,
  viewToolbarAction = null,
  toolbarHost = null,
  showModeToggle = true,
  modeToggleLabel = null,
  showAnnotationCards = false,
  axisGuideRef = null,
  externalCanvasRef = null,
  overlayHost = null,
  canUndoModel = false,
  canRedoModel = false,
  onUndoModel = null,
  onRedoModel = null,
}) {
  const localCanvasRef = useRef(null);
  const canvasRef = externalCanvasRef ?? localCanvasRef;
  const appRef = useRef(null);
  const pathControlDragRef = useRef(null);
  const panningRef = useRef(false);
  const viewPressRef = useRef(null);
  const hoverRef = useRef(null);
  const focusRef = useRef(null);
  const visitedStationRef = useRef(null);
  const lastPanPointRef = useRef(null);
  const drawSettingsRef = useRef({ ...DEFAULT_DRAW_SETTINGS, showAnnotationCards });
  const editableRef = useRef(editable);
  const applyMapModeRef = useRef(null);
  const [, setRevision] = useState(0);

  const {
    onFocusChangeRef,
    onHoverChangeRef,
    onMapRelationsChangeRef,
    onOpenFocusRef,
    onReadyRef,
    onTravelArriveRef,
    onViewChangeRef,
  } = useNarrativeCallbacks({
    onFocusChange,
    onHoverChange,
    onMapRelationsChange,
    onOpenFocus,
    onReady,
    onTravelArrive,
    onViewChange,
  });
  useEffect(() => { applyMapModeRef.current?.(editable); }, [editable]);
  const applyMapHighlight = (map) => {
    const focus = hoverRef.current ?? focusRef.current;
    highlightMetroMap(map, focus);
  };
  const { commit, redraw, redrawPathSegment } = createNarrativeMapRenderer({
    appRef,
    applyMapHighlight,
    drawSettingsRef,
    editableRef,
    onMapRelationsChangeRef,
    setRevision,
  });
  useEffect(() => {
    if (drawSettingsRef.current.showAnnotationCards === showAnnotationCards) return;
    drawSettingsRef.current.showAnnotationCards = showAnnotationCards;
    redraw();
    // Presentation switches must redraw the persistent Paper canvas once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAnnotationCards]);
  const layoutHistoryOnly = modeToggleLabel === "Adjust layout";
  const { redoEdit, undoEdit } = useNarrativeHistory({
    layoutOnly: layoutHistoryOnly,
    appRef,
    canRedoModel,
    canUndoModel,
    editableRef,
    onMapRelationsChangeRef,
    onRedoModel,
    onUndoModel,
    redraw,
  });

  useNarrativeMapLifecycle({
    applyMapHighlight,
    applyMapModeRef,
    appRef,
    canvasRef,
    commit,
    editableRef,
    externalCanvasRef,
    focusRef,
    hoverRef,
    initialMap,
    initialView,
    lastPanPointRef,
    lockedViewport,
    onFocusChangeRef,
    onHoverChangeRef,
    onMapRelationsChangeRef,
    onOpenFocusRef,
    onReadyRef,
    onViewChangeRef,
    pathControlDragRef,
    panningRef,
    redraw,
    redrawPathSegment,
    redoEdit,
    revealTrackIds,
    undoEdit,
    viewPressRef,
    visitedStationRef,
  });

  useExploreRouteReveal({
    appRef,
    mapModel: initialMap,
    revealTrackIds,
  });

  useNarrativeSemanticFrame({
    appRef,
    commit,
    editableRef,
    onMapRelationsChangeRef,
    onSemanticFrameChange,
    semanticVersion,
  });

  useNarrativeFocus({
    appRef,
    applyMapHighlight,
    editableRef,
    focusArticleId,
    focusNodeId,
    focusRequestId,
    focusShouldTravel,
    focusStationId,
    focusTravelTrackIds,
    focusRef,
    onTravelArriveRef,
    visitedStationRef,
  });

  const toggleMapMode = () => {
    const nextEditable = !editable;
    applyMapModeRef.current?.(nextEditable);
    onEditableChange?.(nextEditable);
  };

  const toolbar = <NarrativeToolbar
    canRedo={hasRedo() || (!layoutHistoryOnly && canRedoModel)}
    canUndo={hasUndo() || (!layoutHistoryOnly && canUndoModel)}
    editable={editable}
    onFit={fitMetroMapInView}
    onRedo={redoEdit}
    onToggleEditable={toggleMapMode}
    onUndo={undoEdit}
    onZoom={zoomMetroMap}
    modeToggleLabel={modeToggleLabel}
    showModeToggle={showModeToggle}
    toolbarAction={toolbarAction}
    toolbarContext={toolbarContext}
    viewToolbarAction={viewToolbarAction}
  />;
  const canvasOverlays = <NarrativeCanvasOverlays
    axisGuideRef={axisGuideRef}
    canvasCue={canvasCue}
    contextEnvelope={contextEnvelope}
  />;

  if (externalCanvasRef) return <>
    {toolbarHost ? createPortal(toolbar, toolbarHost) : toolbar}
    {overlayHost ? createPortal(canvasOverlays, overlayHost) : null}
  </>;

  return <div
    className={`metroflow-compose${toolbarHost ? " toolbar-external" : ""}${lockedViewport ? " frame-locked" : ""}`}
  >
    {toolbarHost ? createPortal(toolbar, toolbarHost) : toolbar}
    <div className="metro-editor-grid">
      <div className="metro-canvas-wrap">
        <canvas
          ref={canvasRef}
          aria-label={editable ? "news_metro path editor" : "news_metro"}
          data-map-mode={editable ? "edit" : "read"}
        />
        {canvasOverlays}
      </div>
    </div>
  </div>;
}
