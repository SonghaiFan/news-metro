import { usePresentationControls } from "./PresentationControlsContext";
import { useExploreEntryFit } from "@/features/map/hooks/useExploreEntryFit";
import { NarrativeComposer } from "@/client/features/map/NarrativeComposer";
import { canvasActionCue } from "@/lib/workflow/stageGuidance";
import { useMapImageExport } from "@/features/map/hooks/useMapImageExport";
import { ToolbarButton } from "@/components/ui";

/** Renders the committed route map on the persistent Paper canvas. */
export function RouteMapSurface({ actions, state }) {
  const {
    hoverPathArticles, openPathArticle, rememberMapView, reprojectSemanticFrame,
    selectPathArticle, setMapEditable,
  } = actions;
  const {
    activePathModel, canvasAxisSvgRef, canvasOverlayHost, canvasToolbarAction,
    contextBounds, focusRequestId, focusShouldTravel, focusStationId,
    focusTravelTrackIds, frameStationCount, mapEditable, onMapRelationsChange,
    onMapWorkChange, onTravelArrive, pathHistoryRef, pathHistoryVersion,
    persistentCanvasRef, rememberedMapView, renderSurface, selectedId, surfaceHandoffView,
    semanticLayoutKey, stationPicked, mapSummary, mapTitle, toolbarHost, verticalTime, visibleRouteCount,
    yAxisLabels,
  } = state;
  const presentationControls = usePresentationControls();
  useExploreEntryFit(renderSurface);
  const routeCount = activePathModel.tracks.length;
  const toolbarTitle = renderSurface === "connect"
    ? "Stations ready"
    : renderSurface === "explore" ? "Explore"
      : renderSurface === "present" ? "Present" : "Manage routes";
  const routeSummary = visibleRouteCount === routeCount
    ? `${routeCount} ${routeCount === 1 ? "route" : "routes"}`
    : `${visibleRouteCount} of ${routeCount} routes visible`;
  const { exportError, isSaving, saveImage } = useMapImageExport({
    axisLabels: yAxisLabels,
    axisSvgRef: canvasAxisSvgRef,
    canvasRef: persistentCanvasRef,
    fileName: mapTitle,
    frameBounds: contextBounds,
    mapModel: activePathModel.map,
    presentation: { summary: mapSummary, title: mapTitle },
    onSaved: actions.onMapImageSaved,
    verticalTime,
  });
  const presentationToolbarAction = <>
    <ToolbarButton disabled={!contextBounds || isSaving} onClick={() => void saveImage()}>
      {isSaving ? "Saving…" : "Save image"}
    </ToolbarButton>
    {exportError ? <span className="sr-only" role="alert">{exportError}</span> : null}
    {canvasToolbarAction}
  </>;

  return <NarrativeComposer
    initialMap={activePathModel.map}
    editable={mapEditable}
    onEditableChange={setMapEditable}
    focusArticleId={selectedId}
    focusStationId={focusStationId}
    focusRequestId={focusRequestId}
    focusShouldTravel={renderSurface === "explore" && focusShouldTravel}
    focusTravelTrackIds={focusTravelTrackIds}
    initialView={surfaceHandoffView ?? rememberedMapView ?? activePathModel.view}
    lockedViewport={null}
    contextEnvelope={contextBounds && !["explore", "present"].includes(renderSurface) ? {
      axisLabels: yAxisLabels,
      bounds: contextBounds,
      presentation: null,
      variant: "locked",
      verticalTime,
    } : null}
    onViewChange={rememberMapView}
    semanticVersion={semanticLayoutKey}
    onSemanticFrameChange={reprojectSemanticFrame}
    // Drawing the routes on is how Explore introduces a finished map. Connect
    // and Edit are working surfaces: the routes are already the thing being
    // changed, so replaying their arrival on every entry is noise.
    revealTrackIds={renderSurface === "explore" ? activePathModel.revealTrackIds : []}
    onReady={() => {
      onMapWorkChange?.(null);
    }}
    canUndoModel={pathHistoryVersion >= 0 && pathHistoryRef.current.past.length > 0}
    canRedoModel={pathHistoryVersion >= 0 && pathHistoryRef.current.future.length > 0}
    onUndoModel={actions.undoPathModel}
    onRedoModel={actions.redoPathModel}
    toolbarHost={toolbarHost}
    axisGuideRef={canvasAxisSvgRef}
    onFocusChange={renderSurface === "present" ? undefined : selectPathArticle}
    onOpenFocus={renderSurface === "present" ? undefined : openPathArticle}
    onHoverChange={hoverPathArticles}
    onMapRelationsChange={onMapRelationsChange}
    onTravelArrive={onTravelArrive}
    toolbarContext={<>
      <strong>{renderSurface === "present" ? mapEditable ? "Map layout" : "Share card" : toolbarTitle}</strong>
      {renderSurface === "present" ? presentationControls : null}
      {renderSurface !== "present" ? <span>{renderSurface === "frame"
        ? `${frameStationCount} ${frameStationCount === 1 ? "station" : "stations"}`
        : routeSummary}</span> : null}
    </>}
    canvasCue={renderSurface === "frame"
      ? null
      : renderSurface === "present" && mapEditable
        ? {
          tone: "step",
          text: "Drag an annotation card to place it. Drag a route segment to reshape it.",
        }
        : canvasActionCue({ surface: renderSurface, hasSelection: stationPicked })}
    showModeToggle={renderSurface === "present"}
    modeToggleLabel={renderSurface === "present" ? "Adjust layout" : null}
    showAnnotationCards={["explore", "present"].includes(renderSurface)}
    externalCanvasRef={persistentCanvasRef}
    overlayHost={canvasOverlayHost}
    toolbarAction={renderSurface === "present" ? presentationToolbarAction : canvasToolbarAction}
    viewToolbarAction={renderSurface === "edit"
      ? <ToolbarButton onClick={actions.requestResetMap}>Reset map</ToolbarButton>
      : renderSurface === "present" ? presentationToolbarAction : canvasToolbarAction}
  />;
}
