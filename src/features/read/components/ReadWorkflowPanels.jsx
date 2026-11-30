import { AnimatePresence } from "motion/react";
import { ReadPanel } from "@/client/features/read/ReadPanel";
import { ReadStageDock } from "@/client/features/read/ReadStageDock";

export function ReadWorkflowPanels({ actions, model }) {
  return <>
    {model.mode === "read" ? <ReadStageDock
      articles={model.articles}
      curation={model.curation}
      onRestoreArticle={actions.restoreArticle}
      searchError={model.searchError}
      catalog={model.planCatalog}
      currentPresetKey={model.presetKey}
      previewByPresetKey={model.mapPreviewByPresetKey}
      thinking={model.isPlanPending}
      agentActivity={model.planActivity}
      suggestionError={model.planError}
      onRetry={actions.retrySuggestions}
      coverage={model.coverage}
      gateReason={model.coverageGate}
      frameLocked={model.isFrameLocked}
      contextDraft={model.isFrameDirty}
      trackCount={model.trackCount}
      busy={model.isMapBusy || model.isMapPreparing}
      mapPreparing={model.isMapPreparing}
      mapRestoring={model.isMapRestoring}
      onPreset={actions.beginPresetBundle}
      onScratch={actions.beginScratchFrame}
    /> : null}
    <AnimatePresence initial={false}>
      {model.isVisible ? <ReadPanel
      key="read-panel"
      feedProps={{
        loading: model.isCoverageLoading,
        searchError: model.searchError,
        onChangeKeywords: actions.changeKeywords,
        articles: model.articles,
        editionTitle: model.editionTitle,
        timeRange: model.timeRange,
        selectedId: model.selectedArticleId,
        selectionRequestId: model.mapFocusRequestId,
        linkedArticleIds: model.highlightedArticleIds,
        frameArticleIds: model.frameArticleIds,
        mapRelations: model.mapRelations,
        mapInteractionMode: model.mapInteractionMode,
        axisPickPole: model.axisPickPole,
        hoveredId: model.hoveredId,
        loadVisibleContent: model.mode === "read",
        mapVisible: model.isMapVisible,
        onArticleVisible: actions.hydrateArticleContent,
        onHoverChange: actions.setHoveredId,
        onOpenReader: actions.openReadArticle,
        onOpenOnMap: actions.openFeedArticleOnMap,
        onRetryContent: actions.retryArticleContent,
      }}
    /> : null}
    </AnimatePresence>
  </>;
}
