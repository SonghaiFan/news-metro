"use client";
import { useMapNavigation } from "@/features/map/hooks/useMapNavigation";
import { useMapHover } from "@/features/map/hooks/useMapHover";
import { useFrameAxisInteractions } from "@/features/map/hooks/useFrameAxisInteractions";
import { useMapArticleInteractions } from "@/features/read/hooks/useMapArticleInteractions";
import { usePersistentMapRegion } from "@/features/map/hooks/usePersistentMapRegion";
import { useFrameAxisApplication } from "@/features/map/hooks/useFrameAxisApplication";
import { useMapStageActions } from "@/features/map/hooks/useMapStageActions";
import { useFrameCommitActions } from "@/features/map/hooks/useFrameCommitActions";
import { useFrameEditorState } from "@/features/map/hooks/useFrameEditorState";
import { useFrameLockedHandler } from "@/features/map/hooks/useFrameLockedHandler";
import { useFrameTemplateStateChange } from "@/features/map/hooks/useFrameTemplateStateChange";
import { useSavedEditions } from "@/features/shortcuts/hooks/useSavedEditions";
import { loadFeaturedEdition } from "@/features/shortcuts/services/featuredEditions";
import { savedEditionKey } from "@/features/shortcuts/services/savedEdition";
import { CreateNewsMapStage } from "@/features/search/components/CreateNewsMapStage";
import { MapWorkflowPanels } from "@/features/map/components/MapWorkflowPanels";
import { ReadWorkflowPanels } from "@/features/read/components/ReadWorkflowPanels";
import { useWorkflowPanelActions } from "@/features/map/hooks/useWorkflowPanelActions";
import { useMapCanvasActions } from "@/features/map/hooks/useMapCanvasActions";
import { NewsMapCanvas } from "@/features/map/components/NewsMapCanvas";
import { useMapFocusState } from "@/features/map/hooks/useMapFocusState";
import { useMapWorkflowState } from "@/features/map/hooks/useMapWorkflowState";
import { useRouteEditorState } from "@/features/routes/hooks/useRouteEditorState";
import { useSchemaScopeState } from "@/features/map/hooks/useSchemaScopeState";
import { useReadingState } from "@/features/read/hooks/useReadingState";
import { useWorkspacePresentationState } from "@/features/map/hooks/useWorkspacePresentationState";
import { useScopeManagement } from "@/features/map/hooks/useScopeManagement";
import { MapScopeControl } from "@/features/map/components/MapScopeControl";
import { useStageNavigationController } from "@/features/map/hooks/useStageNavigationController";
import { useNewsMapPresentation } from "@/features/map/hooks/useNewsMapPresentation";
import { useCoverageController } from "@/features/search/hooks/useCoverageController";

import { useMemo, useRef, useState } from "react";
import { LayoutGroup, MotionConfig } from "motion/react";
import { ArticleReaderModal } from "@/features/read/components/ArticleReaderModal";
import { AppNavigation } from "@/client/shared/AppNavigation";
import { MapSchemaEditor } from "@/client/features/context/MapSchemaEditor";
import { CanvasToolbarHost, MapWorkspace } from "@/client/features/map/MapWorkspaceLayout";
import { LABEL, LEAD, SECONDARY_ACTION } from "@/components/ui";
import { UIFeedbackProvider, useUIFeedback } from "@/client/shared/UIFeedback";
import {
  frameAxisIsEmpty,
  frameAxisProblem,
  normalizeFrameAxis,
  sameFrameAxis,
} from "@/lib/context/frameAxisDefinition";
import { requestFrameDocument } from "@/lib/map/frameCompiler";

const STAGE_INDEX = { create: 0, read: 1, frame: 1, connect: 1, edit: 1, explore: 1, present: 1 };

/** @param {{ initialEdition?: import("@/features/demo/services/demoEdition").DemoEdition | null }} props */
function NewsMapApp({ initialEdition = null, onOpenEdition }) {
  const { confirm, toast } = useUIFeedback();
  const { mode, modeRef, isMapRevealPending: mapRevealPending, transitionToMode, revealPreparedMap } = useMapNavigation(initialEdition ? "read" : "create");
  const {
    articles, articlesRef, range, readerArticle, selectedArticle: selected,
    setArticles, setRange, setReaderArticle, setSelectedArticle: setSelected,
  } = useReadingState(initialEdition);
  const {
    areExplorePanelsVisible: explorePanelsVisible,
    isFeedCollapsed: feedCollapsed, mapInteractionMode,
    mobileWorkspacePane, setAreExplorePanelsVisible: setExplorePanelsVisible,
    setIsFeedCollapsed: setFeedCollapsed, setMapInteractionMode,
    setMobileWorkspacePane,
  } = useWorkspacePresentationState();
  const {
    appliedFrameAxis,
    committedFrameSnapshotRef,
    discardFrameEditRequest,
    exploreFrameState,
    frameAxisArticleIds,
    frameAxisDraft,
    frameAxisPickPole,
    frameCommitRequest,
    frameDirtyRef,
    frameReturnModeRef,
    handleFrameStateChange,
    isFrameAxisLoading: frameAxisLoading,
    isFrameDirty: frameDirty,
    isFrameLocked: frameLocked,
    isResolutionZoomEnabled: resolutionZoomEnabled,
    isSemanticPositionEnabled: semanticPositionEnabled,
    markFrameDirty,
    resolutionEditVersion,
    resolutionRequest,
    semanticPositionSnapshotRef,
    setAppliedFrameAxis,
    setDiscardFrameEditRequest,
    setExploreFrameState,
    setFrameAxisArticleIds,
    setFrameAxisDraft,
    setFrameAxisPickPole,
    setFrameCommitRequest,
    setIsFrameAxisLoading: setFrameAxisLoading,
    setIsFrameDirty: setFrameDirty,
    setIsFrameLocked: setFrameLocked,
    setIsResolutionZoomEnabled: setResolutionZoomEnabled,
    setIsSemanticPositionEnabled: setSemanticPositionEnabled,
    setResolutionEditVersion,
    setResolutionRequest,
  } = useFrameEditorState({ mode });
  const {
    customTrackRequest, draftStopCount, findRouteRequest, routeManagerHost,
    setCustomTrackRequest, setDraftStopCount, setFindRouteRequest,
    setRouteManagerHost, setTrackCount, trackCount,
  } = useRouteEditorState();
  const {
    activeMapSnapshotRef, generatedPresets,
    isMapWorkflowBusy: mapWorkflowBusy, isPlanPending: planAsking,
    mapPreviewByPresetKey, mapToolbarHost, mapWork, mapWorkKindRef, planActivity, planError, presetSource,
    previousSchemaChoiceRef, setGeneratedPresets,
    saveMapPreview,
    setIsMapWorkflowBusy: setMapWorkflowBusy, setIsPlanPending: setPlanAsking,
    setMapToolbarHost, setMapWork, setPlanActivity, setPlanError, setPresetSource,
    setSuggestionRetry, suggestionRetry,
  } = useMapWorkflowState(initialEdition?.presets);
  const {
    hoveredId, linkedArticleIds, mapFocusRequestId, mapFocusShouldTravel,
    mapFocusStationId, mapFocusTravelTrackIds, mapRelations, setHoveredId,
    setLinkedArticleIds, setMapFocusRequestId, setMapFocusShouldTravel,
    setMapFocusStationId, setMapFocusTravelTrackIds, setMapRelations,
  } = useMapFocusState();
  const {
    activeScope, draftScope, handleMapDocumentChange,
    isEditingSharedFrame: editSharedFrame, isMultiScope: multiScope,
    isScopeCanvas: scopeCanvas, schemaDocument, schemaEditorSection,
    scopeDocumentUpdate, scopeEntries, selectedScopeKey, setDraftScope,
    setIsEditingSharedFrame: setEditSharedFrame, setSchemaDocument,
    setSchemaEditorSection, setScopeDocumentUpdate, setSelectedScopeKey,
  } = useSchemaScopeState({ activeMapSnapshotRef });
  const storyWorkspaceRef = useRef(null);
  const { mapHoveredArticleIds, setMapHoveredArticleIds, nodeHoverPreview, handleMapHoverArticles } = useMapHover(storyWorkspaceRef);
  const selectMapArticleRef = useRef(null);
  const frameAxisApplied = Boolean(appliedFrameAxis)
    && sameFrameAxis(frameAxisDraft, appliedFrameAxis);
  const visibleSemanticAxis = useMemo(() => {
    if (!semanticPositionEnabled || !frameAxisApplied || !appliedFrameAxis) return null;
    return {
      kind: "semantic_contrast",
      upper: appliedFrameAxis.upper,
      lower: appliedFrameAxis.lower,
    };
  }, [appliedFrameAxis, frameAxisApplied, semanticPositionEnabled]);

  const renderedMapArticles = useMemo(() => semanticPositionEnabled
    ? articles
    : articles.map((article) => ({ ...article, semanticY: 0 })),
  [articles, semanticPositionEnabled]);

  const {
    coverage,
    curation,
    hasRestoredPresets,
    restoreArticle,
    coverageSearch,
    hydrateArticleContent,
    retryArticleContent,
  } = useCoverageController({
    actions: {
      confirm, setAppliedFrameAxis, setArticles, setCustomTrackRequest,
      setDraftScope, setEditSharedFrame, setFindRouteRequest,
      setFrameAxisArticleIds, setFrameAxisDraft, setFrameAxisPickPole,
      setFrameCommitRequest, setFrameDirty, setFrameLocked, setGeneratedPresets,
      setHoveredId, setLinkedArticleIds, setMapHoveredArticleIds, setMapRelations,
      setPlanActivity, setPlanError, setPlanPending: setPlanAsking, setPresetSource, setRange,
      setReaderArticle, setResolutionZoomEnabled, setSchemaDocument,
      setSchemaEditorSection, setSelected, setSelectedScopeKey,
      setSemanticPositionEnabled, setSuggestionRetry, setTrackCount, toast,
      transitionToMode,
    },
    refs: {
      activeMapSnapshotRef, articlesRef, committedFrameSnapshotRef,
      semanticPositionSnapshotRef,
    },
    state: {
      articles, frameLocked,
      initialEdition: initialEdition ? {
        query: initialEdition.query,
        windowDays: initialEdition.windowDays,
        maxArticles: initialEdition.maxArticles,
        fullTextOnly: initialEdition.fullTextOnly ?? false,
      } : null,
      hasInitialPresets: Boolean(initialEdition?.presets?.length),
      mode, suggestionRetry, trackCount,
    },
  });
  const {
    editionQuery,
    isLoading: building,
    searchError: error,
  } = coverageSearch;

  const isDemoEdition = articles.some(({ id }) => String(id).startsWith("demo-energy-"));
  const currentEdition = coverageSearch.isEditionComplete && articles.length && !isDemoEdition && !(initialEdition?.isFeatured && hasRestoredPresets) ? {
    query: editionQuery,
    windowDays: coverageSearch.editionWindowDays,
    maxArticles: coverageSearch.editionArticleLimit,
    fullTextOnly: coverageSearch.editionFullTextOnly,
    window: range, articles, presets: generatedPresets,
  } : null;
  const { savedEditions, remove: removeSavedEdition } = useSavedEditions(currentEdition, mode === "create");

  const frameAxisInteractions = useFrameAxisInteractions({
    appliedFrameAxis, articlesRef, frameAxisArticleIds, frameAxisDraft,
    frameAxisPickPole, markFrameDirty, mode, selectMapArticleRef,
    semanticPositionEnabled, semanticPositionSnapshotRef, setAppliedFrameAxis,
    setArticles, setFrameAxisArticleIds, setFrameAxisDraft, setFrameAxisPickPole,
    setReaderArticle, setSelected, setSemanticPositionEnabled, toast,
  });
  const {
    closeReader,
    handleMapTravelArrive,
    openFeedArticleOnMap,
    openMapNode,
    openReadArticle,
    selectMapNode,
    selectReaderArticle,
    selectStackedReaderArticle,
  } = useMapArticleInteractions({
    articles,
    assignFrameAxisArticle: frameAxisInteractions.assignFrameAxisArticle,
    hydrateArticleContent,
    mapInteractionMode,
    mapRelations,
    mode,
    selectMapArticleRef,
    selected,
    setHoveredId,
    setLinkedArticleIds,
    setMapFocusRequestId,
    setMapFocusShouldTravel,
    setMapFocusStationId,
    setMapFocusTravelTrackIds,
    setMapHoveredArticleIds,
    setReaderArticle,
    setSelected,
  });

  const mapVisible = mapRevealPending || ["frame", "connect", "edit", "explore", "present"].includes(mode);
  const mapPreparingInRead = mode === "read" && Boolean(frameCommitRequest?.plan);
  // Read is a full-width feed, not a reset. Once a frame exists, retain the
  // map behind it so moving around the panel loop never discards its stations
  // or routes just because the reader opens the coverage again.
  const mapRetained = mode === "read" && (frameLocked || frameDirty || mapPreparingInRead);
  const mapMounted = mapVisible || mapRetained;
  // The map is one surface, and nothing that opens over it may change its
  // size. Read slides the map aside rather than replacing it, but on the way
  // the workspace drops its map-stage classes, and the region — absolutely
  // positioned by those classes — collapsed to fit its own content while it
  // was hidden. Paper.js keeps drawing into a backing store sized for the old
  // box, so while the two disagree the drawing is stretched (circles come
  // back as ellipses) and the re-fit afterwards reads as the map being
  // squashed and springing back. Pinning the box it had means the canvas is
  // never re-measured, and returning to the map is a slide and nothing else.
  const mapRegionRef = usePersistentMapRegion({ isMounted: mapMounted, isVisible: mapVisible });
  const {
    beginCustomRoute,
    beginScratchFrame,
    confirmLeavingDraftRoute,
    findAutomaticRoute,
  } = useMapStageActions({
    confirm, draftStopCount, frameCommitRequest, frameDirty, frameLocked,
    frameReturnModeRef, mapWorkflowBusy, mode, modeRef, setCustomTrackRequest,
    setFeedCollapsed, setFindRouteRequest, setFrameAxisPickPole,
    setFrameCommitRequest, setFrameDirty, setMobileWorkspacePane,
    setPresetSource, transitionToMode,
  });
  const {
    beginPresetBundle,
    discardFrameChanges,
    lockMap,
  } = useFrameCommitActions({
    actions: {
      confirm, setAppliedFrameAxis, setArticles, setDiscardFrameEditRequest,
      setDraftScope, setEditSharedFrame, setExploreFrameState, setFeedCollapsed,
      setFrameAxisArticleIds, setFrameAxisDraft, setFrameAxisPickPole,
      setFrameCommitRequest, setFrameDirty, setFrameLocked, setMobileWorkspacePane,
      setPresetSource, setSemanticPositionEnabled, toast, transitionToMode,
    },
    refs: {
      activeMapSnapshotRef, articlesRef, committedFrameSnapshotRef, frameDirtyRef,
      mapWorkKindRef, previousSchemaChoiceRef,
    },
    state: {
      activeScope, appliedFrameAxis, articles, coverageReady: coverage.ready,
      draftScope, editSharedFrame, exploreFrameState, frameAxisArticleIds,
      frameAxisDraft, frameCommitRequest, frameDirty, frameLocked,
      mapWorkflowBusy, presetSource, schemaDocument, scopeCanvas,
      selectedScopeKey, trackCount,
    },
  });
  const applyFrameAxis = useFrameAxisApplication({
    articles, exploreFrameState, frameAxisArticleIds, frameAxisDraft,
    frameAxisLoading, mapWorkflowBusy, setAppliedFrameAxis, setArticles,
    setFrameAxisLoading, setFrameAxisPickPole, setMapWork, setMapWorkflowBusy,
    setSelected, toast,
  });
  const { goHome, openStage } = useStageNavigationController({
    actions: {
      confirmLeavingDraftRoute, lockMap, setExploreFrameState,
      setExplorePanelsVisible, setFeedCollapsed, setFrameAxisPickPole,
      setMobileWorkspacePane, transitionToMode,
    },
    refs: { frameReturnModeRef, modeRef },
    state: {
      activeScope, editSharedFrame, feedCollapsed, frameDirty, frameLocked,
      mapVisible, schemaDocument, scopeCanvas,
    },
  });
  const confirmRemoveSaved = async edition => {
    if (await confirm({
      title: `Remove “${edition.query}”?`,
      message: "The saved edition is deleted from this device. You can search for it again.",
      confirmLabel: "Remove",
      cancelLabel: "Keep",
    })) removeSavedEdition(edition.key);
  };
  const openSavedEdition = async edition => {
    if (currentEdition && savedEditionKey(currentEdition) === edition.key) { void openStage("read"); return; }
    if ((frameLocked || trackCount) && !await confirm({
      title: "Replace the current map?",
      message: "Opening a saved edition clears the stations and routes you have built.",
      confirmLabel: "Open saved edition",
      cancelLabel: "Keep this map",
    })) return;
    onOpenEdition(edition);
  };
  const openFeaturedStory = async ({ id }) => {
    if ((frameLocked || trackCount) && !await confirm({
      title: "Replace the current map?",
      message: "Opening a featured story clears the stations and routes you have built.",
      confirmLabel: "Open featured story",
      cancelLabel: "Keep this map",
    })) return;
    try { onOpenEdition(await loadFeaturedEdition(id)); }
    catch (reason) { toast(reason.message, { id: "featured-story", tone: "error" }); }
  };
  const {
    activeStage, axisPresetNote, contextFacts, coverageGate, frameResolution,
    isReadPanelVisible: readPanelVisible, lockedStationCount, nodeHoverArticle,
    planCatalog, presetName, previousContext,
  } = useNewsMapPresentation({
    actions: { openStage },
    state: {
      activeScope, appliedFrameAxis, articles, coverage, draftScope,
      editSharedFrame, exploreFrameState, frameAxisApplied,
      frameAxisDraft, generatedPresets, mode, nodeHoverPreview, presetSource,
      schemaDocument, scopeCanvas, scopeEntries, semanticPositionEnabled,
    },
  });

  const scopeManagement = useScopeManagement({
    actions: {
      confirm, setDraftScope, setEditSharedFrame, setExploreFrameState,
      setFrameDirty, setFrameLocked, setMapWorkflowBusy, setResolutionRequest,
      setResolutionZoomEnabled, setSchemaDocument, setScopeDocumentUpdate,
      setSelectedScopeKey, toast,
    },
    refs: { committedFrameSnapshotRef },
    state: {
      activeScope, draftScope, editSharedFrame, exploreFrameState, frameDirty,
      mapWorkflowBusy, mode, schemaDocument, scopeCanvas, scopeEntries,
    },
  });
  const {
    addScope, isResolutionEditingDisabled: resolutionEditingDisabled,
    requestResolutionChange, selectContextElement,
  } = scopeManagement;

  const handleFrameTemplateStateChange = useFrameTemplateStateChange({
    actions: {
      setDraftScope, setEditSharedFrame, setExploreFrameState, setFeedCollapsed,
      setFrameCommitRequest, setFrameDirty, setMapWork, setMapWorkflowBusy,
      setPresetSource, setSelectedScopeKey, toast, transitionToMode,
    },
    refs: { activeMapSnapshotRef, mapWorkKindRef, previousSchemaChoiceRef },
    state: { coverageTotal: coverage.total, exploreFrameState, presetName },
  });
  const handleFrameLocked = useFrameLockedHandler({
    actions: {
      revealPreparedMap, setAppliedFrameAxis, setArticles, setDraftScope,
      setEditSharedFrame, setExploreFrameState, setExplorePanelsVisible,
      setFeedCollapsed, setFrameAxisArticleIds, setFrameAxisDraft,
      setFrameAxisPickPole, setFrameCommitRequest, setFrameDirty, setFrameLocked,
      setMapWork, setMapWorkflowBusy, setMobileWorkspacePane, setPresetSource, setResolutionRequest,
      setResolutionZoomEnabled, setSchemaDocument, setSelectedScopeKey,
      setSemanticPositionEnabled, transitionToMode,
    },
    refs: {
      activeMapSnapshotRef, articlesRef, committedFrameSnapshotRef,
      previousSchemaChoiceRef,
    },
    state: {
      draftScope, exploreFrameState, frameCommitRequest, frameDirty, presetSource,
    },
  });
  const workflowPanelActions = useWorkflowPanelActions({
    actions: {
      confirmLeavingDraftRoute, requestResolutionChange, selectContextElement,
      setExplorePanelsVisible, setFeedCollapsed, setHoveredId,
      setSchemaEditorSection, setSuggestionRetry, transitionToMode,
    },
    state: { editSharedFrame, scopeCanvas },
  });
  const mapCanvasActions = useMapCanvasActions({
    actions: {
      selectContextElement, setExplorePanelsVisible, setResolutionEditVersion,
      setResolutionRequest, setResolutionZoomEnabled, transitionToMode,
    },
    state: { editSharedFrame, scopeCanvas },
  });
  const highlightedArticleIds = useMemo(
    () => [...new Set([...linkedArticleIds, ...mapHoveredArticleIds])],
    [linkedArticleIds, mapHoveredArticleIds],
  );

  const scopeControl = <MapScopeControl
    actions={scopeManagement}
    model={{
      draftScope, isDisabled: mapWorkflowBusy || frameDirty || draftStopCount > 0,
      isFrameStage: activeStage === "frame",
      isVisible: scopeEntries.length > 0
        && (multiScope || ["frame", "connect", "edit"].includes(activeStage)),
      scopeCanvas, scopeEntries,
      selectedValue: draftScope?.key
        ?? (activeStage === "frame" && editSharedFrame ? "__shared__" : activeScope?.key),
    }}
  />;

  return <main id="main-content" className={`app-shell frank-app min-h-dvh max-[720px]:[--frank-header-height:6rem] mode-${mode}`}>
    {schemaEditorSection && schemaDocument?.provenance.mapPlan ? <MapSchemaEditor
      plan={schemaDocument.provenance.mapPlan} articles={articles} initialSection={schemaEditorSection}
      onClose={() => setSchemaEditorSection(null)} onApply={async (plan) => {
        const document = await requestFrameDocument({ plan, articles });
        if (document.provenance.routeWarnings?.length) throw new Error(document.provenance.routeWarnings.join(" "));
        setSchemaEditorSection(null);
        setPresetSource({ key: "edited-schema", name: plan.title, summary: plan.summary, plan });
        mapWorkKindRef.current = "frame";
        setFrameCommitRequest({ plan, document, requestKey: `schema:${Date.now()}` });
        transitionToMode("frame", () => { setFeedCollapsed(false); setMobileWorkspacePane("map"); });
      }} /> : null}
    <a className="fixed top-3 left-3 z-[100] -translate-y-[180%] rounded-[3px] bg-ink px-3.5 py-2.5 text-white transition-transform duration-150 focus:translate-y-0" href="#app-content">Skip to content</a>
    <AppNavigation mode={mode} frameLocked={frameLocked} frameDirty={frameDirty} trackCount={trackCount} busy={mapWorkflowBusy}
      onHome={goHome} onNavigate={openStage} />
    <div id="app-content" className={`app-content stage-viewport ${mode === "create" ? "h-dvh" : "h-[calc(100dvh-var(--frank-header-height))]"} min-h-0 w-full overflow-clip`} tabIndex={-1}>
      <div className="stage-track flex h-full w-full will-change-transform transition-transform duration-[320ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none" style={{ transform: `translate3d(-${STAGE_INDEX[mode] * 100}%, 0, 0)` }}>
        <CreateNewsMapStage
          hasCurrentMap={frameLocked || Boolean(trackCount)}
          isActive={mode === "create"}
          onReturnToRead={() => { void openStage("read"); }}
          search={coverageSearch}
          savedEditions={savedEditions}
          onOpenFeatured={openFeaturedStory}
          onOpenSaved={openSavedEdition}
          onRemoveSaved={confirmRemoveSaved}
        />
        <section className="stage-panel stage-panel-story relative h-full min-w-0 flex-[0_0_100%] overflow-hidden aria-hidden:pointer-events-none" aria-label={mode === "edit" ? "Edit a custom route" : mode === "frame" ? "Edit the map context" : mode === "connect" ? "Connect the news map" : mode === "explore" ? "Explore the news map" : mode === "present" ? "Present the news map" : "Read the source articles"} aria-hidden={mode === "create"} inert={mode === "create"}>
          {articles.length || mode === "read" ? <MotionConfig reducedMotion="user">
            <LayoutGroup id="news-map-stage-panels">
              <MapWorkspace
                workspaceRef={storyWorkspaceRef}
                stage={activeStage}
                mapVisible={mapVisible}
                mobilePane={mobileWorkspacePane}
                retained={mapRetained}
                feedCollapsed={feedCollapsed}
                panelsHidden={activeStage === "present" || (activeStage === "explore" && !explorePanelsVisible)}
              >
            <CanvasToolbarHost mounted={mapMounted} visible={mapVisible} hostRef={setMapToolbarHost} />
            <ReadWorkflowPanels
              actions={{
                ...workflowPanelActions, beginPresetBundle, beginScratchFrame,
                hydrateArticleContent, restoreArticle,
                openFeedArticleOnMap, openReadArticle, retryArticleContent,
              }}
              model={{
                activeStage, areExplorePanelsVisible: explorePanelsVisible,
                articles, axisPickPole: mode === "frame" ? frameAxisPickPole : null,
                coverage, curation,
                coverageGate, editionTitle: editionQuery,
                frameArticleIds: mode === "frame" && Array.isArray(exploreFrameState.articleIds)
                  ? exploreFrameState.articleIds : null,
                highlightedArticleIds, hoveredId,
                isCoverageLoading: building, isFrameDirty: frameDirty,
                isFrameLocked: frameLocked, isMapBusy: mapWorkflowBusy,
                isMapMounted: mapMounted, isMapPreparing: mapPreparingInRead,
                isMapRestoring: Boolean(frameCommitRequest?.cacheHit),
                isMapVisible: mapVisible, isPlanPending: planAsking,
                isVisible: readPanelVisible, mapFocusRequestId, mapInteractionMode,
                mapRelations, mode, planActivity, planCatalog, planError,
                mapPreviewByPresetKey,
                presetKey: presetSource?.key, searchError: error,
                selectedArticleId: selected?.id ?? null, timeRange: range, trackCount,
              }}
            />
            <MapWorkflowPanels
              actions={{
                ...workflowPanelActions, addScope, applyFrameAxis, beginCustomRoute,
                changeFrameAxisPole: frameAxisInteractions.changeFrameAxisPole,
                changeSemanticPosition: frameAxisInteractions.changeSemanticPosition,
                discardFrameChanges, findAutomaticRoute, lockMap, setRouteManagerHost,
                toggleFrameAxisArticlePick: frameAxisInteractions.toggleFrameAxisArticlePick,
              }}
              model={{
                activeStage, areContextSettingsDisabled: Boolean(draftScope)
                  || (scopeCanvas && !editSharedFrame && frameDirty),
                articles, axisPickPole: frameAxisPickPole, axisPresetNote,
                axisUpper: frameAxisDraft.upper, axisLower: frameAxisDraft.lower,
                canDiscardFrame: frameDirty && Boolean(committedFrameSnapshotRef.current),
                contextFacts, frameResolution, hasScopes: Boolean(scopeEntries.length),
                isAddScopeDisabled: mapWorkflowBusy || frameDirty || Boolean(draftScope)
                  || scopeEntries.length >= 6,
                isAxisApplied: frameAxisApplied,
                isAxisBusy: frameAxisLoading,
                isAxisLowerFromArticle: Boolean(frameAxisArticleIds.lower),
                isAxisUpperFromArticle: Boolean(frameAxisArticleIds.upper),
                isManualRouteMode: mapInteractionMode === "route-draw",
                isMapBusy: mapWorkflowBusy, isMapVisible: mapVisible,
                isNewScope: Boolean(draftScope), isScopeNameValid: !draftScope
                  || Boolean(draftScope.title.trim()),
                isScopeOnly: scopeCanvas && !editSharedFrame,
                isSemanticPositionEnabled: semanticPositionEnabled,
                isSharedEditing: scopeCanvas && editSharedFrame, mode,
                presetName, previousConnectContext: previousContext.connect,
                previousFrameContext: previousContext.frame,
                resolutionEditVersion,
                resolutionZoom: resolutionRequest?.value
                  ?? exploreFrameState.resolutionZoom
                  ?? schemaDocument?.frame.resolution.zoom
                  ?? 1,
                schemaDocument, schemaPlan: schemaDocument?.provenance.mapPlan,
                scopeControl,
                showConnectPanel: mapVisible && ["connect", "explore"].includes(activeStage)
                  && (activeStage !== "explore" || explorePanelsVisible),
                showFramePanel: mapVisible && ["frame", "connect"].includes(activeStage)
                  && !frameCommitRequest?.plan,
                trackCount, viewXEndMs: exploreFrameState.viewXEndMs,
                viewXStartMs: exploreFrameState.viewXStartMs,
                visibleArticleCount: exploreFrameState.visibleArticleCount,
                visibleStationCount: exploreFrameState.visibleStationCount,
              }}
            />
            <NewsMapCanvas
              actions={{
                ...mapCanvasActions, handleFrameLocked, handleFrameStateChange,
                handleFrameTemplateStateChange, handleMapDocumentChange,
                handleMapHoverArticles, handleMapTravelArrive, markFrameDirty,
                openMapNode, requestResolutionChange, selectMapNode,
                saveMapPreview,
                setDraftStopCount, setMapInteractionMode, setMapRelations,
                setMapWork, setTrackCount,
              }}
              model={{
                areExplorePanelsVisible: explorePanelsVisible,
                articles: renderedMapArticles,
                beginCustomTrackRequest: mode === "edit" ? customTrackRequest : 0,
                discardFrameEditRequest, draftScope, editSharedFrame,
                editingScopeKey: draftScope?.key ?? activeScope?.key ?? null,
                findRouteRequest, focusRequestId: mapFocusRequestId,
                focusShouldTravel: mapFocusShouldTravel,
                focusStationId: mapFocusStationId,
                focusTravelTrackIds: mapFocusTravelTrackIds,
                frameResolution, frameStationCount: lockedStationCount,
                hoverAnchor: nodeHoverPreview?.anchor, hoverArticle: nodeHoverArticle,
                hoveredId, isMapMounted: mapMounted, isMapVisible: mapVisible,
                isResolutionEditingDisabled: resolutionEditingDisabled,
                isResolutionZoomEnabled: resolutionZoomEnabled,
                isSemanticPositionEnabled: semanticPositionEnabled,
                mapSummary: schemaDocument?.provenance?.mapPlan?.summary
                  ?? presetSource?.summary ?? "",
                mapTitle: schemaDocument?.provenance?.mapPlan?.title
                  ?? presetName ?? editionQuery,
                mapRegionRef, mapWork, mobileWorkspacePane,
                editionTitle: editionQuery, presetName,
                resolutionRequest, routeManagerHost: mode === "connect" || mode === "edit"
                  ? routeManagerHost : null,
                scopeDocumentUpdate, selectedArticleId: selected?.id,
                semanticAxis: visibleSemanticAxis,
                showPanelToggle: activeStage === "explore",
                surface: mapRevealPending || mapPreparingInRead
                  ? (mapRevealPending || frameCommitRequest?.cacheHit ? "explore" : "frame")
                  : mode,
                templateRequest: mode === "frame" || mapPreparingInRead
                  ? frameCommitRequest : null,
                toolbarHost: ["frame", "connect", "edit", "explore", "present"].includes(mode)
                  ? mapToolbarHost : undefined,
              }}
            />
              </MapWorkspace>
            </LayoutGroup>
          </MotionConfig> : null}
        </section>
      </div>
    </div>
    {readerArticle ? <ArticleReaderModal
      article={readerArticle}
      articles={articles}
      mapRelations={mapRelations}
      // A grouped station is an article stack in every map stage. Scatter
      // stages do not publish route relations yet, so pass the article ids
      // captured by the node hit directly instead of limiting the stack to
      // Explore. Route-neighbor travel remains Explore-only via mapReader.
      stackArticleIds={mapVisible ? linkedArticleIds : []}
      mapReader={mode === "explore" && mapInteractionMode === "view"}
      onClose={closeReader}
      onSelectArticle={selectReaderArticle}
      onSelectStackArticle={selectStackedReaderArticle}
    /> : null}
  </main>;
}

/** @param {{ initialEdition?: import("@/features/demo/services/demoEdition").DemoEdition | null }} props */
export default function App({ initialEdition = null }) {
  // A saved edition starts a fresh workspace, exactly as the demo edition does.
  const [opened, setOpened] = useState({ count: 0, edition: initialEdition });
  return <UIFeedbackProvider><NewsMapApp key={opened.count} initialEdition={opened.edition}
    onOpenEdition={edition => setOpened(({ count }) => ({ count: count + 1, edition }))} /></UIFeedbackProvider>;
}
