import { ArticleScatterCanvas } from "@/client/features/map/ArticleScatterCanvas";
import { isViewportCrop } from "@/features/map/utils/frameCanvasHelpers";

/** Renders frame editing or route drafting on the persistent Paper canvas. */
export function ScatterMapSurface({ actions, state }) {
  const {
    activePathModel, articles, canvasAxisSvgRef, canvasOverlayHost, compiledFrame,
    contextBounds, currentPathModel, discardCameraRef, draftScope, editSharedFrame,
    editingScopeKey, editorResetVersion, eligibleStationIds, frameAggregationRate,
    frameEditorCrop, frameEditorView, frameResolutionLabel, hoveredId, interactionMode,
    lockedScatterStations, lockedViewport, otherScopeArticleIds, persistentCanvasRef,
    preparedTemplateRequestKey, redrawingRoute, rememberedMapView, renderSurface, surfaceHandoffView,
    resolutionEditingDisabled, resolutionRequest, resolutionZoomEnabled, scatterNodes,
    scopeEntry, scopeMemberships, scopeNodes, scopeOnly, selectedId, semanticLayoutKey,
    sharedStations, templateRequest, toolbarHost, verticalTime,
  } = state;
  const isFrame = renderSurface === "frame";
  const selectedArticleIds = isFrame && scopeEntry
    ? editSharedFrame
      ? compiledFrame.scope.articleIds
      : scopeEntry.document.frame.scope.articleIds
    : isFrame
      ? currentPathModel?.frameEditor?.selectedArticleIds
        ?? ((currentPathModel?.frameDocument?.map
          || currentPathModel?.frameDocument?.provenance?.mapPlan?.frame?.scope.kind === "article_ids")
          ? compiledFrame?.scope.articleIds : null)
      : null;

  return <ArticleScatterCanvas
    key={`${editorResetVersion}:${scopeEntry
      ? `${editingScopeKey}:${isFrame && editSharedFrame ? "shared" : "scope"}`
      : "canvas"}`}
    articles={articles}
    nodes={scopeEntry && isFrame && !editSharedFrame ? scopeNodes : scatterNodes}
    selectedId={selectedId}
    hoveredId={hoveredId}
    onSelect={actions.onSelect}
    onOpen={actions.onOpen}
    onHoverArticles={actions.onHoverArticles}
    onFindPath={actions.addTrackFromCurrentView}
    onApplyFrameTemplate={actions.applyFrameTemplate}
    initialView={isFrame && frameEditorView
      ? surfaceHandoffView ?? discardCameraRef.current ?? frameEditorView
      : rememberedMapView ?? currentPathModel?.view ?? null}
    initialScopeView={isFrame ? lockedViewport : null}
    initialCropFrame={isFrame ? frameEditorCrop : undefined}
    initialSelectedArticleIds={selectedArticleIds}
    fitInitialCropToArticles={isFrame && !scopeEntry
      && isViewportCrop(currentPathModel?.frameEditor?.crop)}
    lockedViewport={null}
    onViewChange={actions.rememberMapView}
    onCancelAddTrack={actions.cancelAddTrack}
    existingTrackCount={currentPathModel?.tracks.length ?? 0}
    frameSemantic={{ key: semanticLayoutKey, upper: null, lower: null }}
    updateAxes={actions.updateAxes}
    toolbarHost={toolbarHost}
    readOnlyPreview={isFrame}
    routeDrawing={interactionMode === "route-draw"}
    initialDraftStationIds={redrawingRoute?.stationIds}
    frameResolutionLabel={frameResolutionLabel}
    frameAggregationRate={frameAggregationRate}
    axisGuideRef={canvasAxisSvgRef}
    externalCanvasRef={persistentCanvasRef}
    overlayHost={canvasOverlayHost}
    templateRequest={templateRequest && !templateRequest.cacheHit
      ? { ...templateRequest, requestKey: preparedTemplateRequestKey }
      : null}
    onTemplateStateChange={actions.onTemplateStateChange}
    initialLassoActive={Boolean(draftScope)}
    contextOtherArticleIds={otherScopeArticleIds}
    contextScopeMemberships={scopeMemberships}
    savedContextEnvelope={contextBounds}
    preserveEditorCamera
    resolutionZoomEnabled={resolutionZoomEnabled}
    resolutionEditingDisabled={resolutionEditingDisabled}
    onResolutionZoomChange={actions.onResolutionZoomChange}
    resolutionRequest={isFrame ? resolutionRequest : null}
    onResolutionRequest={actions.onResolutionRequest}
    onResolutionApplied={actions.onResolutionApplied}
    onResolutionEdit={actions.onResolutionEdit}
    scopeSelectionEnabled={!(scopeEntry && editSharedFrame && isFrame)}
    eligibleStationIds={!isFrame ? eligibleStationIds : null}
    resolutionLocked={(!isFrame && Boolean(currentPathModel?.frameDocument))
      || (isFrame && scopeOnly)}
    lockedResolutionZoom={compiledFrame?.resolution.zoom ?? null}
    layoutGrid={currentPathModel?.map?.layoutGrid ?? null}
    lockedStations={isFrame ? (scopeOnly ? sharedStations : null) : lockedScatterStations}
    onFrameStateChange={actions.onFrameStateChange}
    onFrameEdit={actions.onFrameEdit}
    onFrameSelectionChange={actions.onFrameSelectionChange}
    onDraftCountChange={actions.onDraftStopCountChange}
    verticalTime={verticalTime}
  />;
}
