import { useEffect } from "react";
import paper from "paper";
import { mapDebug } from "@/lib/shared/mapDebug";
import { createMapRelationsSnapshot } from "@/lib/map/mapRelations";
import {
  clearMetroCurrentPosition,
  clearMetroFrameViewport,
  clearMetroMapHover,
  enableMouseWheelZoom,
  setCanvasCursor,
  stopMetroTrackRevealAnimation,
  stopMetroTravelAnimation,
  subscribeMetroViewChange,
  syncMetroCanvasGrid,
} from "@/lib/map/metroflowView";
import { createNarrativePointerController } from "@/features/map/adapters/createNarrativePointerController";
import { createNarrativeResizeController } from "@/features/map/adapters/createNarrativeResizeController";
import { initializeNarrativeMapCanvas } from "@/features/map/adapters/initializeNarrativeMapCanvas";
import { mapResolutionSummary } from "@/features/map/adapters/narrativeMapDetails";

export function useNarrativeMapLifecycle({
  applyMapHighlight,
  applyMapModeRef,
  appRef,
  canvasRef,
  commit,
  editableRef,
  externalCanvasRef,
  focusRef,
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
  hoverRef,
  undoEdit,
  visitedStationRef,
  viewPressRef,
}) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const { app, outgoingCamera } = initializeNarrativeMapCanvas({
      canvas, editableRef, externalCanvasRef, initialMap, onLabelDragEnd: () => commit(),
    });
    appRef.current = app;
    visitedStationRef.current = null;
    onMapRelationsChangeRef.current?.(createMapRelationsSnapshot(app.map));
    const resizeController = createNarrativeResizeController({
      app, canvas, initialView, lockedViewport, onReady: () => onReadyRef.current?.(),
      outgoingCamera, redraw, revealTrackIds,
    });
    const publishView = () => {
      if (!paper.view?.center || !Number.isFinite(paper.view.zoom)) return;
      onViewChangeRef.current?.({
        center: { x: paper.view.center.x, y: paper.view.center.y }, zoom: paper.view.zoom,
      });
    };
    applyMapModeRef.current = (nextEditable) => {
      if (editableRef.current === nextEditable) return;
      editableRef.current = nextEditable;
      stopMetroTravelAnimation("map-mode-change");
      setCanvasCursor(canvas, "pan");
      mapDebug("map:mode", {
        editable: nextEditable, cameraZoom: paper.view.zoom, map: mapResolutionSummary(app.map),
      });
    };
    const unsubscribeGrid = subscribeMetroViewChange(() => {
      syncMetroCanvasGrid(canvas, app.map.layoutGrid);
      publishView();
    });
    syncMetroCanvasGrid(canvas, app.map.layoutGrid);
    resizeController.resize();
    const disableMouseWheelZoom = enableMouseWheelZoom(canvas);
    const observer = new ResizeObserver(resizeController.resize);
    observer.observe(canvas.parentElement);
    const disposePointerController = createNarrativePointerController({
      applyMapHighlight, canvas, commit, editableRef, focusRef, hoverRef, lastPanPointRef,
      map: app.map, getMap: () => appRef.current?.map, onFocusChangeRef, onHoverChangeRef, onOpenFocusRef, pathControlDragRef,
      panningRef, redrawPathSegment, redoEdit, undoEdit, viewPressRef,
    });
    return () => {
      resizeController.dispose();
      applyMapModeRef.current = null;
      onMapRelationsChangeRef.current?.(null);
      stopMetroTrackRevealAnimation("composer-unmount");
      stopMetroTravelAnimation("composer-unmount");
      clearMetroCurrentPosition();
      clearMetroFrameViewport();
      unsubscribeGrid();
      disableMouseWheelZoom();
      observer.disconnect();
      disposePointerController();
      clearMetroMapHover(app.map);
      if (!externalCanvasRef) paper.project.clear();
    };
    // The initial map owns this Paper.js editor instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCanvasRef, initialMap]);
}
