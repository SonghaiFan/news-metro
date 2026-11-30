import { useCallback } from "react";

/** Restores the last committed frame snapshot after an abandoned edit. */
export function useFrameDiscardAction({ actions, refs, state }) {
  const {
    setAppliedFrameAxis, setArticles, setDiscardFrameEditRequest, setDraftScope,
    setExploreFrameState, setFrameAxisArticleIds, setFrameAxisDraft,
    setFrameAxisPickPole, setFrameCommitRequest, setFrameDirty, setFrameLocked,
    setSemanticPositionEnabled,
  } = actions;
  const { committedFrameSnapshotRef, frameDirtyRef } = refs;
  const { activeScope, draftScope, editSharedFrame, mapWorkflowBusy, schemaDocument } = state;
  return useCallback(() => {
    const snapshot = committedFrameSnapshotRef.current;
    if (!snapshot || mapWorkflowBusy) return;
    if (draftScope) {
      setDraftScope(null);
      setFrameCommitRequest(null);
      setFrameDirty(false);
      setFrameLocked(true);
      const frame = activeScope.document.frame;
      setExploreFrameState({
        ...snapshot.frameState,
        articleIds: frame.scope.articleIds,
        visibleArticleCount: frame.scope.articleIds.length,
        visibleStationCount: frame.stations.length,
      });
      return;
    }
    setFrameCommitRequest(null);
    setFrameAxisPickPole(null);
    const restoredFrame = editSharedFrame ? schemaDocument.frame : activeScope?.document.frame;
    setExploreFrameState(restoredFrame ? {
      ...snapshot.frameState,
      articleIds: restoredFrame.scope.articleIds,
      visibleArticleCount: restoredFrame.scope.articleIds.length,
      visibleStationCount: restoredFrame.stations.length,
    } : snapshot.frameState);
    setFrameAxisDraft(snapshot.axis);
    setAppliedFrameAxis(snapshot.appliedAxis);
    setFrameAxisArticleIds(snapshot.axisArticleIds);
    setSemanticPositionEnabled(snapshot.semanticPositionEnabled ?? true);
    setArticles((current) => current.map((article) => snapshot.semanticYByArticle.has(article.id)
      ? { ...article, semanticY: snapshot.semanticYByArticle.get(article.id) }
      : article));
    frameDirtyRef.current = false;
    setFrameDirty(false);
    setFrameLocked(true);
    setDiscardFrameEditRequest((request) => request + 1);
  }, [activeScope, committedFrameSnapshotRef, draftScope, editSharedFrame,
    frameDirtyRef, mapWorkflowBusy, schemaDocument, setAppliedFrameAxis,
    setArticles, setDiscardFrameEditRequest, setDraftScope, setExploreFrameState,
    setFrameAxisArticleIds, setFrameAxisDraft, setFrameAxisPickPole,
    setFrameCommitRequest, setFrameDirty, setFrameLocked, setSemanticPositionEnabled]);
}
