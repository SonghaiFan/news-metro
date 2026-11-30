import { useCallback } from "react";
import {
  frameAxisIsEmpty,
  frameAxisProblem,
  normalizeFrameAxis,
  sameFrameAxis,
} from "@/lib/context/frameAxisDefinition";
import {
  CUSTOM_SEMANTIC_FRAME_TEMPLATE,
  STATION_FRAME_TEMPLATE,
} from "@/lib/context/explorePresets";
import { presetProblem } from "@/lib/plans/presetCatalog";
import { readCachedMapSnapshot } from "@/lib/plans/mapSnapshotCache";
import { useFrameDiscardAction } from "@/features/map/hooks/useFrameDiscardAction";

/** Owns preset selection, frame commit requests, and restoring the saved frame. */
export function useFrameCommitActions({ actions, refs, state }) {
  const {
    confirm, setAppliedFrameAxis, setArticles, setDraftScope, setEditSharedFrame,
    setExploreFrameState, setFeedCollapsed, setFrameAxisArticleIds,
    setFrameAxisDraft, setFrameAxisPickPole, setFrameCommitRequest,
    setFrameDirty, setFrameLocked, setMobileWorkspacePane, setPresetSource,
    setSemanticPositionEnabled, setDiscardFrameEditRequest, toast, transitionToMode,
  } = actions;
  const {
    activeScope, appliedFrameAxis, articles, coverageReady, draftScope,
    editSharedFrame, exploreFrameState, frameAxisArticleIds, frameAxisDraft,
    frameDirty, frameLocked, mapWorkflowBusy, presetSource, schemaDocument,
    scopeCanvas, selectedScopeKey, trackCount,
  } = state;
  const {
    activeMapSnapshotRef, articlesRef, committedFrameSnapshotRef, frameDirtyRef,
    mapWorkKindRef, previousSchemaChoiceRef,
  } = refs;
  const beginPresetBundle = useCallback((preset) => {
    if (mapWorkflowBusy || state.frameCommitRequest || !coverageReady || !preset) return;
    const problem = presetProblem(preset);
    if (problem) {
      toast(problem, { id: "map-plan", tone: "error", duration: 8_000 });
      return;
    }
    const cachedSnapshot = readCachedMapSnapshot(preset, articlesRef.current);
    previousSchemaChoiceRef.current = {
      presetSource, frameDirty, draftScope, selectedScopeKey, editSharedFrame,
      exploreFrameState, activeMapSnapshot: activeMapSnapshotRef.current,
    };
    activeMapSnapshotRef.current = null;
    mapWorkKindRef.current = preset.origin === "generated" ? "generate" : "preset";
    setDraftScope(null);
    setEditSharedFrame(true);
    setFrameDirty(false);
    setPresetSource(preset);
    setFrameAxisPickPole(null);
    setFrameCommitRequest({
      plan: preset.plan,
      document: cachedSnapshot?.document ?? preset.document,
      cacheHit: Boolean(cachedSnapshot),
      frameState: cachedSnapshot?.frameState ?? null,
      requestKey: `${cachedSnapshot ? "preset-cache" : "preset-bundle"}:${preset.key}:${Date.now()}`,
    });
    setMobileWorkspacePane("stories");
    setFeedCollapsed(false);
  }, [activeMapSnapshotRef, articlesRef, coverageReady, draftScope, editSharedFrame,
    exploreFrameState, frameDirty, mapWorkKindRef, mapWorkflowBusy, presetSource,
    previousSchemaChoiceRef, selectedScopeKey, setDraftScope, setEditSharedFrame,
    setFeedCollapsed, setFrameAxisPickPole, setFrameCommitRequest, setFrameDirty,
    setMobileWorkspacePane, setPresetSource, state.frameCommitRequest, toast]);

  const lockMap = useCallback(async () => {
    mapWorkKindRef.current = "frame";
    const axis = normalizeFrameAxis(frameAxisDraft);
    const usesDefaultAxis = frameAxisIsEmpty(axis);
    const minimumStations = scopeCanvas && !editSharedFrame ? 1 : 2;
    if (mapWorkflowBusy || (draftScope && !draftScope.title.trim())
      || exploreFrameState.visibleStationCount < minimumStations
      || frameAxisProblem(axis)
      || (!usesDefaultAxis && !sameFrameAxis(axis, appliedFrameAxis))) return;
    if (!frameDirty && frameLocked) {
      transitionToMode("connect", () => {
        setMobileWorkspacePane("map");
        setFeedCollapsed(true);
      });
      return;
    }
    if (trackCount && !scopeCanvas) {
      const accepted = await confirm({
        title: "Crop the frame and routes?",
        message: `Stops outside the new frame will be removed from the ${trackCount === 1 ? "current route" : `${trackCount} current routes`}. Each route keeps its remaining stops in order; only a route with fewer than 2 stops will be removed.`,
        confirmLabel: "Crop map",
        cancelLabel: "Keep editing",
      });
      if (!accepted) return;
    }
    const frameTemplate = usesDefaultAxis
      ? STATION_FRAME_TEMPLATE
      : CUSTOM_SEMANTIC_FRAME_TEMPLATE;
    const parameters = usesDefaultAxis ? {} : {
      upperAnchor: axis.upper,
      lowerAnchor: axis.lower,
      upperArticleId: frameAxisArticleIds.upper ?? "",
      lowerArticleId: frameAxisArticleIds.lower ?? "",
    };
    setFrameCommitRequest(scopeCanvas ? {
      canvasEdit: draftScope ? "create" : editSharedFrame ? "shared" : "scope",
      name: draftScope?.title ?? activeScope.title,
      template: frameTemplate.template,
      parameters,
      requestKey: `scope:${activeScope.key}:${Date.now()}`,
    } : {
      ...frameTemplate,
      parameters,
      requestKey: `${frameTemplate.key}:${Date.now()}`,
    });
  }, [activeScope, appliedFrameAxis, confirm, draftScope, editSharedFrame,
    exploreFrameState.visibleStationCount, frameAxisArticleIds, frameAxisDraft,
    frameDirty, frameLocked, mapWorkKindRef, mapWorkflowBusy, scopeCanvas,
    setFeedCollapsed, setFrameCommitRequest, setMobileWorkspacePane, trackCount,
    transitionToMode]);

  const discardFrameChanges = useFrameDiscardAction({ actions, refs, state });

  return { beginPresetBundle, discardFrameChanges, lockMap };
}
