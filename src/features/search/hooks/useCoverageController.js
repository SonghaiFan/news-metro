import { useCallback, useMemo, useRef, useState } from "react";
import { DEFAULT_FRAME_AXIS } from "@/lib/context/frameAxisDefinition";
import { coverageProgress } from "@/lib/coverage/coverageProgress";
import { createMapAwareFeedLayout } from "@/lib/read/readFeedLayout";
import { useMapPlanSuggestions } from "@/features/map/hooks/useMapPlanSuggestions";
import { useArticleHydration } from "@/features/read/hooks/useArticleHydration";
import { readArticleCache } from "@/features/read/services/articleContent";
import { useArticleCuration } from "@/features/read/hooks/useArticleCuration";
import { useCoverageSearch } from "@/features/search/hooks/useCoverageSearch";

export function useCoverageController({ actions, refs, state }) {
  const {
    confirm, setAppliedFrameAxis, setArticles, setCustomTrackRequest,
    setDraftScope, setEditSharedFrame, setFindRouteRequest,
    setFrameAxisArticleIds, setFrameAxisDraft, setFrameAxisPickPole,
    setFrameCommitRequest, setFrameDirty, setFrameLocked, setGeneratedPresets,
    setHoveredId, setLinkedArticleIds, setMapHoveredArticleIds, setMapRelations,
    setPlanActivity, setPlanError, setPlanPending, setPresetSource, setRange, setReaderArticle,
    setResolutionZoomEnabled, setSchemaDocument, setSchemaEditorSection,
    setSelected, setSelectedScopeKey, setSemanticPositionEnabled,
    setSuggestionRetry, setTrackCount, toast, transitionToMode,
  } = actions;
  const {
    activeMapSnapshotRef, articlesRef, committedFrameSnapshotRef,
    semanticPositionSnapshotRef,
  } = refs;
  const { articles, frameLocked, initialEdition, mode, suggestionRetry, trackCount } = state;
  const canHideRef = useRef(true);
  canHideRef.current = mode === "read" && !frameLocked && !trackCount;
  const { applyCuration, curation, keepArticleIdsRef, resetCuration, restoreArticle } = useArticleCuration({ articlesRef, canHideRef, setArticles });
  // Restored presets stand until this reader loads other coverage.
  const [hasRestoredPresets, setHasRestoredPresets] = useState(Boolean(state.hasInitialPresets));
  const editionKey = useMemo(
    () => articles.map(({ id }) => id).sort().join("|"),
    [articles],
  );
  const { hydrate: hydrateArticleContent, reset: resetContentRequests } = useArticleHydration({
    isReading: mode === "read",
    editionKey,
    articlesRef,
    setArticles,
    setSelected,
    setReaderArticle,
    setLinkedArticleIds,
    setMapHoveredArticleIds,
  });
  const retryArticleContent = useCallback((article) => (
    hydrateArticleContent(article, { priority: true, retry: true }).then((result) => {
      if (result?.content_status === "ok") setSuggestionRetry((count) => count + 1);
      return result;
    })
  ), [hydrateArticleContent, setSuggestionRetry]);
  const applySearchResult = (result) => {
    resetContentRequests();
    setPresetSource(null);
    activeMapSnapshotRef.current = null;
    setGeneratedPresets([]);
    setArticles((result.articles ?? [])
      .map(readArticleCache)
      .filter(({ content_status: contentStatus }) => contentStatus !== "irrelevant"));
    setRange(result.window);
    setFrameAxisDraft({ ...DEFAULT_FRAME_AXIS });
    setAppliedFrameAxis(null);
    setFrameAxisArticleIds({ upper: null, lower: null });
    setFrameAxisPickPole(null);
    setSemanticPositionEnabled(true);
    semanticPositionSnapshotRef.current = null;
  };
  const coverageSearch = useCoverageSearch({
    confirmReplacement: async () => !(frameLocked || trackCount) || await confirm({
      title: "Replace the current map?",
      message: "Loading new coverage clears the stations and routes you have built.",
      confirmLabel: "Load new coverage",
      cancelLabel: "Keep this map",
    }),
    beginCoverage: () => {
      setHasRestoredPresets(false);
      resetCuration();
      resetContentRequests();
      setGeneratedPresets([]);
      setPlanActivity([]);
      setPlanError(null);
      setArticles([]);
      setSchemaDocument(null);
      setSchemaEditorSection(null);
      setDraftScope(null);
      setSelectedScopeKey(null);
      setEditSharedFrame(false);
      setResolutionZoomEnabled(false);
      setRange(null);
      setSelected(null);
      setReaderArticle(null);
      setLinkedArticleIds([]);
      setMapHoveredArticleIds([]);
      setHoveredId(null);
      setMapRelations(null);
      setFrameCommitRequest(null);
      committedFrameSnapshotRef.current = null;
      setFrameLocked(false);
      setFrameDirty(false);
      setCustomTrackRequest(0);
      setFindRouteRequest(0);
      setTrackCount(0);
      transitionToMode("read");
    },
    receiveArticle: (article) => setArticles((current) => (
      current.some(({ id }) => id === article.id) ? current : [...current, article]
    )),
    completeCoverage: (result) => {
      applySearchResult(result);
      createMapAwareFeedLayout(result.articles, null, { range: result.window })
        .slice(0, 3)
        .forEach(({ article }) => { void hydrateArticleContent(article, { priority: true }); });
    },
  }, initialEdition);
  const coverage = coverageProgress(articles, {
    expectedTotal: coverageSearch.isLoading && coverageSearch.editionFullTextOnly
      ? coverageSearch.editionArticleLimit : 0,
    isSearching: coverageSearch.isLoading,
  });
  useMapPlanSuggestions({
    applyCuration,
    articlesRef,
    coverageReady: !hasRestoredPresets && coverage.ready,
    editionArticleLimit: coverageSearch.editionArticleLimit,
    editionComplete: coverageSearch.isEditionComplete,
    editionQuery: coverageSearch.editionQuery,
    editionWindowDays: coverageSearch.editionWindowDays,
    keepArticleIdsRef,
    setGeneratedPresets,
    setPlanActivity,
    setPlanAsking: setPlanPending,
    setPlanError,
    suggestionRetry,
    toast,
  });

  return { curation, restoreArticle, hasRestoredPresets, coverage, coverageSearch, hydrateArticleContent, retryArticleContent };
}
