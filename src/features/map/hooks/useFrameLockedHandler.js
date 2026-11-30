import { DEFAULT_FRAME_AXIS } from "@/lib/context/frameAxisDefinition";
import {
  mapDocumentSignature,
  writeCachedMapSnapshot,
} from "@/lib/plans/mapSnapshotCache";

export function useFrameLockedHandler({ actions, refs, state }) {
  const {
    revealPreparedMap,
    setAppliedFrameAxis,
    setArticles,
    setDraftScope,
    setEditSharedFrame,
    setExploreFrameState,
    setExplorePanelsVisible,
    setFeedCollapsed,
    setFrameAxisArticleIds,
    setFrameAxisDraft,
    setFrameAxisPickPole,
    setFrameCommitRequest,
    setFrameDirty,
    setFrameLocked,
    setMapWork,
    setMapWorkflowBusy,
    setMobileWorkspacePane,
    setPresetSource,
    setResolutionRequest,
    setResolutionZoomEnabled,
    setSchemaDocument,
    setSelectedScopeKey,
    setSemanticPositionEnabled,
    transitionToMode,
  } = actions;
  const {
    activeMapSnapshotRef,
    articlesRef,
    committedFrameSnapshotRef,
    previousSchemaChoiceRef,
  } = refs;
  const {
    draftScope,
    exploreFrameState,
    frameCommitRequest,
    frameDirty,
    presetSource,
  } = state;

  return (frameDocument, frameSummary) => {
    previousSchemaChoiceRef.current = null;
    setSchemaDocument(frameDocument);
    if (draftScope) {
      setSelectedScopeKey(draftScope.key);
      setDraftScope(null);
    }
    setMapWork((current) => current ? { ...current, phase: "draw" } : current);
    const hasPresetRoutes = Boolean(frameDocument?.frame?.tracks?.length);
    if (!hasPresetRoutes && frameDirty) setPresetSource(null);

    const compiledProjections = frameDocument?.map?.sharedFrame?.frame?.projections
      ?? frameDocument?.frame?.projections
      ?? [];
    const projectionsByArticleId = new Map(compiledProjections
      .map((projection) => [projection.articleId, projection]));
    if (projectionsByArticleId.size) {
      setArticles((current) => current.map((article) => {
        const projection = projectionsByArticleId.get(article.id);
        return projection ? { ...article, semanticY: projection.semanticY } : article;
      }));
    }

    const compiledAxis = frameDocument?.frame?.axes?.y;
    const isTimeline = compiledAxis?.kind === "constant";
    const savedAxis = compiledAxis?.upper && compiledAxis?.lower
      ? { upper: compiledAxis.upper, lower: compiledAxis.lower }
      : { ...DEFAULT_FRAME_AXIS };
    const committedFrameState = frameSummary
      ? { ...frameSummary }
      : { ...exploreFrameState };
    committedFrameSnapshotRef.current = {
      frameState: committedFrameState,
      axis: savedAxis,
      appliedAxis: compiledAxis?.upper && compiledAxis?.lower ? savedAxis : null,
      axisArticleIds: {
        upper: compiledAxis?.upperArticleId ?? null,
        lower: compiledAxis?.lowerArticleId ?? null,
      },
      semanticPositionEnabled: !isTimeline,
      semanticYByArticle: new Map(articlesRef.current.map((article) => {
        const projection = projectionsByArticleId.get(article.id);
        return [article.id, projection?.semanticY ?? article.semanticY];
      })),
    };

    setFrameAxisDraft(savedAxis);
    setAppliedFrameAxis(compiledAxis?.upper && compiledAxis?.lower ? savedAxis : null);
    setSemanticPositionEnabled(!isTimeline);
    setFrameAxisArticleIds({
      upper: compiledAxis?.upperArticleId ?? null,
      lower: compiledAxis?.lowerArticleId ?? null,
    });

    if (frameCommitRequest?.plan && presetSource) {
      writeCachedMapSnapshot(presetSource, articlesRef.current, {
        document: frameDocument,
        frameState: committedFrameState,
      });
      activeMapSnapshotRef.current = {
        preset: presetSource,
        articles: articlesRef.current.map(({ id }) => ({ id })),
        documentSignature: mapDocumentSignature(frameDocument),
      };
    }
    if (frameCommitRequest?.plan) {
      setDraftScope(null);
      setSelectedScopeKey(frameDocument.map?.frames[0]?.key ?? null);
      setEditSharedFrame(false);
      setResolutionRequest(null);
      setResolutionZoomEnabled(false);
    }
    setFrameAxisPickPole(null);

    const finishMapTransition = () => {
      if (frameSummary) setExploreFrameState(committedFrameState);
      setFrameCommitRequest(null);
      setFrameLocked(true);
      setFrameDirty(false);
      setMapWorkflowBusy(false);
      setMobileWorkspacePane("map");
      setFeedCollapsed(true);
      if (hasPresetRoutes) setExplorePanelsVisible(true);
    };
    if (hasPresetRoutes && !frameCommitRequest?.canvasEdit) {
      revealPreparedMap("explore", finishMapTransition);
    } else {
      transitionToMode("connect", finishMapTransition);
    }
  };
}
