import { ArticleNodeCanvas } from "@/client/features/map/ArticleNodeCanvas";
import { NodeArticleHoverCard } from "@/client/features/read/NodeArticleHoverCard";
import { MapCanvasSurface } from "@/client/features/map/MapWorkspaceLayout";
import { ToolbarButton } from "@/components/ui";

export function NewsMapCanvas({ actions, model }) {
  return <>
    {model.isMapVisible ? <NodeArticleHoverCard
      article={model.hoverArticle}
      anchor={model.hoverAnchor}
    /> : null}
    <MapCanvasSurface
      mounted={model.isMapMounted}
      visible={model.isMapVisible}
      mobilePane={model.mobileWorkspacePane}
      working={model.mapWork}
      regionRef={model.mapRegionRef}
    >
      <ArticleNodeCanvas
        articles={model.articles}
        editingScopeKey={model.editingScopeKey}
        draftScope={model.draftScope}
        scopeDocumentUpdate={model.scopeDocumentUpdate}
        editSharedFrame={model.editSharedFrame}
        resolutionZoomEnabled={model.isResolutionZoomEnabled}
        resolutionEditingDisabled={model.isResolutionEditingDisabled}
        onResolutionZoomChange={actions.changeResolutionZoom}
        resolutionRequest={model.resolutionRequest}
        onResolutionEdit={actions.markResolutionEdited}
        onResolutionRequest={actions.requestResolutionChange}
        onResolutionApplied={actions.finishResolutionRequest}
        onRouteDrawRequest={actions.beginRouteDrawing}
        selectedId={model.selectedArticleId}
        focusStationId={model.focusStationId}
        focusRequestId={model.focusRequestId}
        focusShouldTravel={model.focusShouldTravel}
        focusTravelTrackIds={model.focusTravelTrackIds}
        hoveredId={model.hoveredId}
        onSelect={actions.selectMapNode}
        onOpen={actions.openMapNode}
        onHoverArticles={actions.handleMapHoverArticles}
        onInteractionModeChange={actions.setMapInteractionMode}
        onMapRelationsChange={actions.setMapRelations}
        onTravelArrive={actions.handleMapTravelArrive}
        surface={model.surface}
        externalToolbarHost={model.toolbarHost}
        mapTitle={model.mapTitle ?? model.presetName ?? model.editionTitle ?? "news-map"}
        mapSummary={model.mapSummary}
        onMapImageSaved={actions.saveMapPreview}
        canvasToolbarAction={model.showPanelToggle ? <ToolbarButton
          className="min-w-[5.6rem]"
          aria-pressed={model.areExplorePanelsVisible}
          onClick={actions.toggleExplorePanels}
        >{model.areExplorePanelsVisible ? "Hide panels" : "Show panels"}</ToolbarButton> : null}
        externalRouteManagerHost={model.routeManagerHost}
        templateRequest={model.templateRequest}
        onTemplateStateChange={actions.handleFrameTemplateStateChange}
        onMapWorkChange={actions.setMapWork}
        onFrameStateChange={actions.handleFrameStateChange}
        onFrameEdit={actions.markFrameDirty}
        onDocumentChange={actions.handleMapDocumentChange}
        onFrameLocked={actions.handleFrameLocked}
        discardFrameEditRequest={model.discardFrameEditRequest}
        findRouteRequest={model.findRouteRequest}
        beginCustomTrackRequest={model.beginCustomTrackRequest}
        onTrackCountChange={actions.setTrackCount}
        onDraftStopCountChange={actions.setDraftStopCount}
        frameResolutionLabel={model.frameResolution.category}
        frameAggregationRate={model.frameResolution.aggregationRate}
        frameStationCount={model.frameStationCount}
        semanticAxis={model.semanticAxis}
        semanticPositionEnabled={model.isSemanticPositionEnabled}
      />
    </MapCanvasSurface>
  </>;
}
