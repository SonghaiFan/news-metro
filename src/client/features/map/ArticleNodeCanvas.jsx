import { useVerticalTimeProjection } from "@/features/map/hooks/useVerticalTimeProjection";
import { useArticleMapGeometry } from "@/features/map/hooks/useArticleMapGeometry";
import { usePathModelHistory } from "@/features/map/hooks/usePathModelHistory";
import { useFramePresentation } from "@/features/map/hooks/useFramePresentation";
import { useMapSurfaceTransition } from "@/features/map/hooks/useMapSurfaceTransition";
import { useArticleNodeRouteController } from "@/features/map/hooks/useArticleNodeRouteController";
import { useArticleNodeFrameWorkflow } from "@/features/map/hooks/useArticleNodeFrameWorkflow";
import { RouteManager } from "@/features/map/components/RouteManager";
import { RouteMapSurface } from "@/features/map/components/RouteMapSurface";
import { ScatterMapSurface } from "@/features/map/components/ScatterMapSurface";
import { ArticleNodeCanvasLayout } from "@/features/map/components/ArticleNodeCanvasLayout";
import { useEffect, useRef, useState } from "react";
import { useMapAxes } from "@/features/map/hooks/useMapAxes";
import { useUIFeedback } from "@/client/shared/UIFeedback.jsx";
export function ArticleNodeCanvas({
  articles,
  selectedId,
  focusStationId = null,
  focusRequestId = 0,
  focusShouldTravel = false,
  focusTravelTrackIds = [],
  hoveredId = null,
  onSelect,
  onOpen,
  onHoverArticles,
  onInteractionModeChange = null,
  onMapRelationsChange = null,
  onTravelArrive = null,
  mapHeader = null,
  externalToolbarHost = undefined, externalRouteManagerHost = null,
  canvasToolbarAction = null,
  mapSummary = "", mapTitle = "news-map", onMapImageSaved = null,
  surface = "edit",
  editingScopeKey = null,
  draftScope = null,
  scopeDocumentUpdate = null,
  editSharedFrame = false,
  resolutionZoomEnabled = false,
  resolutionEditingDisabled = false,
  onResolutionZoomChange,
  resolutionRequest,
  onResolutionRequest,
  onResolutionApplied,
  onResolutionEdit,
  onRouteDrawRequest = null,
  templateRequest = null,
  onTemplateStateChange = null,
  onMapWorkChange = null,
  restoreFrameRequest = 0,
  onFrameRestored = null,
  discardFrameEditRequest = 0,
  onFrameEditDiscarded = null,
  onFrameStateChange = null,
  onFrameEdit = null,
  onFrameSelectionChange = null,
  onFrameLocked = null,
  resetFrameRequest = 0,
  findRouteRequest = 0,
  beginCustomTrackRequest = 0,
  onTrackCountChange = null,
  onDocumentChange = null,
  onDraftStopCountChange = null,
  frameResolutionLabel = "Overview",
  frameAggregationRate = 0,
  frameStationCount = 0,
  semanticAxis = null, semanticPositionEnabled = true,
}) {
  const { confirm, dismissToast, toast } = useUIFeedback();
  const verticalTime = useVerticalTimeProjection();
  const mapProjectionRef = useRef(verticalTime);
  const mapViewRef = useRef({ articleSetKey: null, verticalTime: null, view: null });
  const [internalToolbarHost, setInternalToolbarHost] = useState(null);
  const toolbarHost = externalToolbarHost === undefined ? internalToolbarHost : externalToolbarHost;
  const restorePathModelSnapshotRef = useRef(null);
  const setAsideModelRef = useRef(null);
  const [addingTrack, setAddingTrack] = useState(true);
  const [redrawingRoute, setRedrawingRoute] = useState(null);
  const [mapEditable, setMapEditable] = useState(false);
  const {
    articleById,
    articleSetKey,
    nodes,
    semanticLayoutKey,
    span,
    start,
  } = useArticleMapGeometry(articles, verticalTime);
  const {
    commitPathModel,
    latestPathModelRef,
    pathHistoryRef,
    pathHistoryVersion,
    pathModel,
    redoPathModel,
    setPathModel,
    undoPathModel,
  } = usePathModelHistory({ articleSetKey, restoreSnapshotRef: restorePathModelSnapshotRef });
  const currentPathModel = pathModel?.articleSetKey === articleSetKey
    ? pathModel
    : null;
  const visibleRouteCount = currentPathModel?.tracks.filter((route) => !route.hidden).length ?? 0;
  const rememberedMapView = mapViewRef.current.articleSetKey === articleSetKey
    && mapViewRef.current.verticalTime === verticalTime
    ? mapViewRef.current.view
    : null;
  const activePathModel = !addingTrack ? currentPathModel : null;
  const frameEditorViewRef = useRef(null);
  const {
    canvasOverlayHost,
    interactionMode,
    markStationPicked,
    persistentCanvasRef,
    renderSurface,
    setCanvasOverlayHost,
    showPathMap,
    stationPicked,
    surfaceHandoffView,
  } = useMapSurfaceTransition({
    activePathModel,
    frameEditorViewRef,
    mapEditable,
    onInteractionModeChange,
    onMapRelationsChange,
    setMapEditable,
    surface,
  });
  const {
    axisNodes,
    compiledFrame,
    contextBounds,
    displayedAxes,
    eligibleStationIds,
    frameEditorCrop,
    frameEditorView,
    lockedScatterStations,
    lockedViewport,
    otherScopeArticleIds,
    scatterNodes,
    scopeEntry,
    scopeMemberships,
    scopeNodes,
    scopeOnly,
    sharedStations,
    yAxisLabels,
  } = useFramePresentation({
    articleById,
    articles,
    currentPathModel,
    draftScope,
    editSharedFrame,
    editingScopeKey,
    nodes,
    renderSurface,
    semanticAxis,
    semanticPositionEnabled,
    verticalTime,
  });
  frameEditorViewRef.current = frameEditorView;
  useEffect(() => { if (currentPathModel?.frameDocument) onDocumentChange?.(currentPathModel.frameDocument); }, [currentPathModel?.frameDocument, onDocumentChange]);
  useEffect(() => { onTrackCountChange?.(visibleRouteCount); }, [onTrackCountChange, visibleRouteCount]);
  const { xAxisSvgRef, yAxisSvgRef, canvasAxisSvgRef, updateAxes } = useMapAxes({
    axisNodes, verticalTime, yAxisLabels, axes: displayedAxes, selectedId, hoveredId, start, span,
  });
  const routeController = useArticleNodeRouteController({
    actions: {
      commitPathModel, confirm, markStationPicked, onFrameLocked, onHoverArticles,
      onMapWorkChange, onOpen, onRouteDrawRequest, onSelect, onTemplateStateChange,
      setAddingTrack, setMapEditable, setPathModel, setRedrawingRoute, toast,
    },
    state: {
      activePathModel, articleById, articleSetKey, articles, compiledFrame,
      currentPathModel, editingScopeKey, findRouteRequest, latestPathModelRef,
      lockedScatterStations, mapProjectionRef, mapViewRef, nodes, pathModel,
      redrawingRoute, restorePathModelSnapshotRef, scopeDocumentUpdate,
      templateRequest, verticalTime,
    },
  });
  const frameWorkflow = useArticleNodeFrameWorkflow({
    actions: {
      commitPathModel, dismissToast, onFrameEditDiscarded, onFrameLocked,
      onFrameRestored, setAddingTrack, setMapEditable, setPathModel, toast,
    },
    routeController,
    state: {
      articleSetKey, articles, beginCustomTrackRequest, currentPathModel,
      discardFrameEditRequest, draftScope, editSharedFrame, editingScopeKey,
      latestPathModelRef, mapViewRef, renderSurface, resetFrameRequest,
      restoreFrameRequest, setAsideModelRef, templateRequest, verticalTime,
    },
  });
  const routeManager = activePathModel && (renderSurface === "connect"
    || (mapEditable && renderSurface === "edit"))
    ? <RouteManager
      isBusy={routeController.findingTrack}
      onDeleteRoute={routeController.routeManagement.requestDeleteRoute}
      onEditStops={routeController.routeManagement.editRouteStops}
      onToggleAllVisibility={routeController.routeManagement.toggleAllVisibility}
      onToggleRouteVisibility={routeController.routeManagement.toggleRouteVisibility}
      routes={routeController.routeManagement.managedRoutes}
      visibleCount={routeController.routeManagement.visibleCount}
    />
    : null;
  return <ArticleNodeCanvasLayout state={{
    activePathModel, externalRouteManagerHost, externalToolbarHost, lockedViewport, mapEditable,
    mapHeader, mapSummary, mapTitle, persistentCanvasRef, renderSurface, routeManager, setCanvasOverlayHost, setMapEditable,
    setInternalToolbarHost, showPathMap, toolbarHost,
    verticalTime, xAxisSvgRef, yAxisLabels, yAxisSvgRef,
  }}>
      {showPathMap ? <RouteMapSurface
        actions={{
          hoverPathArticles: routeController.hoverPathArticles, openPathArticle: routeController.openPathArticle,
          redoPathModel, rememberMapView: routeController.rememberMapView,
          reprojectSemanticFrame: routeController.reprojectSemanticFrame,
          requestResetMap: routeController.routeManagement.requestResetMap,
          selectPathArticle: routeController.selectPathArticle, setMapEditable, undoPathModel,
          onMapImageSaved,
        }}
        state={{
          activePathModel, canvasAxisSvgRef, canvasOverlayHost, canvasToolbarAction,
          contextBounds, focusRequestId, focusShouldTravel, focusStationId,
          focusTravelTrackIds, frameStationCount, mapEditable, onMapRelationsChange,
          onMapWorkChange, onTravelArrive, pathHistoryRef, pathHistoryVersion,
          persistentCanvasRef, rememberedMapView, renderSurface, selectedId,
          surfaceHandoffView,
          semanticLayoutKey, stationPicked, mapSummary, mapTitle, toolbarHost, verticalTime, visibleRouteCount,
          yAxisLabels,
        }}
      /> : <ScatterMapSurface
        actions={{
          addTrackFromCurrentView: routeController.addTrackFromCurrentView,
          applyFrameTemplate: frameWorkflow.applyFrameTemplate,
          cancelAddTrack: routeController.cancelAddTrack, onDraftStopCountChange,
          onFrameEdit, onFrameSelectionChange, onFrameStateChange, onHoverArticles,
          onOpen, onResolutionApplied, onResolutionEdit, onResolutionRequest,
          onResolutionZoomChange, onSelect, onTemplateStateChange,
          rememberMapView: routeController.rememberMapView, updateAxes,
        }}
        state={{
          activePathModel, articles, canvasAxisSvgRef, canvasOverlayHost, compiledFrame,
          contextBounds, currentPathModel, discardCameraRef: frameWorkflow.discardCameraRef,
          draftScope, editSharedFrame,
          editingScopeKey, editorResetVersion: frameWorkflow.editorResetVersion,
          eligibleStationIds, frameAggregationRate,
          frameEditorCrop, frameEditorView, frameResolutionLabel, hoveredId, interactionMode,
          lockedScatterStations, lockedViewport, otherScopeArticleIds, persistentCanvasRef,
          preparedTemplateRequestKey: frameWorkflow.preparedTemplateRequestKey, redrawingRoute,
          rememberedMapView, renderSurface,
          surfaceHandoffView,
          resolutionEditingDisabled, resolutionRequest, resolutionZoomEnabled, scatterNodes,
          scopeEntry, scopeMemberships, scopeNodes, scopeOnly, selectedId, semanticLayoutKey,
          sharedStations, templateRequest, toolbarHost, verticalTime,
        }}
      />}
  </ArticleNodeCanvasLayout>;
}
