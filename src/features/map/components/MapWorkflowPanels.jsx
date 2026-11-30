import { AnimatePresence } from "motion/react";
import { FrameControls } from "@/client/features/context/ExplorePresetControls";
import { JourneyContextPanel } from "@/client/features/routes/JourneyContextPanel";
import { MapSchemaDetails } from "@/client/features/context/MapSchemaDetails";
import { StageWorkflowPanel } from "@/client/shared/StageWorkflowPanel";
import { ConnectStageControls } from "@/features/routes/components/ConnectStageControls";
import { stageKicker } from "@/lib/workflow/journeyRoutes";

export function MapWorkflowPanels({ actions, model }) {
  return <AnimatePresence initial={false} mode="sync">
    {model.showFramePanel ? <StageWorkflowPanel
      key={`frame-panel-${model.activeStage === "frame" ? "controls" : "context"}`}
      stage="frame"
      revealKey={model.resolutionEditVersion}
      position={model.activeStage === "frame" ? "right" : "left"}
      variant={model.activeStage === "frame" ? "control" : "context"}
    >
      {model.activeStage === "frame" ? <FrameControls
        scopeControl={model.scopeControl}
        onAddScope={model.hasScopes ? actions.addScope : null}
        addScopeDisabled={model.isAddScopeDisabled}
        contextFacts={model.contextFacts}
        resolutionZoom={model.resolutionZoom}
        resolutionLabel={model.frameResolution.category}
        resolutionEditVersion={model.resolutionEditVersion}
        contextSettingsDisabled={model.areContextSettingsDisabled}
        onEditSemantic={actions.editSemanticSettings}
        onResolutionChange={actions.changeResolution}
        scopeOnly={model.isScopeOnly}
        newScope={model.isNewScope}
        scopeNameValid={model.isScopeNameValid}
        sharedEditing={model.isSharedEditing}
        visibleArticleCount={model.visibleArticleCount}
        visibleStationCount={model.visibleStationCount}
        viewXStartMs={model.viewXStartMs}
        viewXEndMs={model.viewXEndMs}
        busy={model.isMapBusy}
        axisBusy={model.isAxisBusy}
        axisUpper={model.axisUpper}
        axisLower={model.axisLower}
        axisApplied={model.isAxisApplied}
        semanticPositionEnabled={model.isSemanticPositionEnabled}
        axisPickPole={model.axisPickPole}
        axisUpperFromArticle={model.isAxisUpperFromArticle}
        axisLowerFromArticle={model.isAxisLowerFromArticle}
        locked={false}
        kicker={stageKicker("frame", { preset: model.presetName })}
        presetNote={model.axisPresetNote}
        onAxisChange={actions.changeFrameAxisPole}
        onSemanticPositionChange={actions.changeSemanticPosition}
        onApplyAxis={actions.applyFrameAxis}
        onPickArticle={actions.toggleFrameAxisArticlePick}
        onLock={actions.lockMap}
        canDiscard={model.canDiscardFrame}
        onDiscard={actions.discardFrameChanges}
      /> : <JourneyContextPanel showStories={false} previous={model.previousFrameContext} />}
    </StageWorkflowPanel> : null}
    {model.showConnectPanel ? <StageWorkflowPanel
      key={`connect-panel-${model.activeStage === "connect" ? "controls" : "context"}`}
      stage="connect"
      title={model.activeStage === "connect" ? "Routes" : "Map"}
      position={model.activeStage === "connect" ? "right" : "left"}
      variant={model.activeStage === "connect" ? "control" : "context"}
    >
      {model.activeStage === "connect" ? <ConnectStageControls
        scopeControl={model.scopeControl}
        surface={model.mode}
        manualRouteMode={model.isManualRouteMode}
        routeManagerHostRef={actions.setRouteManagerHost}
        trackCount={model.trackCount}
        busy={model.isMapBusy}
        onFindRoute={actions.findAutomaticRoute}
        onCustom={actions.beginCustomRoute}
        onFinishEdit={actions.finishRouteEditing}
      /> : <div>
        <JourneyContextPanel showStories={false} previous={model.previousFrameContext} />
        <JourneyContextPanel showStories={false} previous={model.previousConnectContext} />
        {model.schemaPlan ? <div className="px-4 pt-3 pb-1">
          <details className="schema-preview">
            <summary>Map schema</summary>
            <MapSchemaDetails plan={model.schemaPlan} document={model.schemaDocument} articles={model.articles} />
            <button type="button" className="schema-text-button" disabled={model.isMapBusy} onClick={actions.openSchemaEditor}>Edit schema details</button>
          </details>
        </div> : null}
      </div>}
    </StageWorkflowPanel> : null}
  </AnimatePresence>;
}
