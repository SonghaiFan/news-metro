import { requestScopeEdit } from "@/lib/map/frameCompiler";

export function useScopeManagement({ actions, refs, state }) {
  const {
    confirm, setDraftScope, setEditSharedFrame, setExploreFrameState,
    setFrameDirty, setFrameLocked, setMapWorkflowBusy, setResolutionRequest,
    setResolutionZoomEnabled, setSchemaDocument, setScopeDocumentUpdate,
    setSelectedScopeKey, toast,
  } = actions;
  const { committedFrameSnapshotRef } = refs;
  const {
    activeScope, draftScope, editSharedFrame, exploreFrameState, frameDirty,
    mapWorkflowBusy, mode, schemaDocument, scopeCanvas, scopeEntries,
  } = state;
  const isResolutionEditingDisabled = mapWorkflowBusy || Boolean(draftScope)
    || (scopeCanvas && !editSharedFrame && frameDirty);

  const selectContextElement = (scopeKey) => {
    const isSharedFrame = scopeKey === "__shared__";
    setEditSharedFrame(isSharedFrame);
    if (!isSharedFrame) {
      setSelectedScopeKey(scopeKey);
      setResolutionZoomEnabled(false);
    }
    const frame = isSharedFrame
      ? schemaDocument.frame
      : scopeEntries.find(({ key }) => key === scopeKey).document.frame;
    setExploreFrameState((current) => ({
      ...current,
      articleIds: frame.scope.articleIds,
      visibleArticleCount: frame.scope.articleIds.length,
      visibleStationCount: frame.stations.length,
    }));
  };
  const requestResolutionChange = (change) => {
    if (mode !== "frame" || isResolutionEditingDisabled) return;
    if (scopeCanvas && !editSharedFrame) selectContextElement("__shared__");
    setResolutionRequest({ ...change, id: crypto.randomUUID() });
  };
  const manageScope = async (frameKey, options) => {
    if (mapWorkflowBusy || frameDirty) return;
    setMapWorkflowBusy(true);
    try {
      const document = await requestScopeEdit(schemaDocument, frameKey, undefined, fetch, options);
      const selectedKey = document.map.frames.some(({ key }) => key === activeScope?.key)
        ? activeScope.key : document.map.frames[0].key;
      setSelectedScopeKey(selectedKey);
      setSchemaDocument(document);
      setScopeDocumentUpdate({ document, key: crypto.randomUUID() });
      const frame = editSharedFrame ? document.frame
        : document.map.frames.find(({ key }) => key === selectedKey).document.frame;
      const nextFrameState = {
        ...exploreFrameState,
        articleIds: frame.scope.articleIds,
        visibleArticleCount: frame.scope.articleIds.length,
        visibleStationCount: frame.stations.length,
      };
      setExploreFrameState(nextFrameState);
      if (committedFrameSnapshotRef.current) {
        committedFrameSnapshotRef.current.frameState = nextFrameState;
      }
    } catch (error) {
      toast(error.message, { tone: "error" });
    } finally {
      setMapWorkflowBusy(false);
    }
  };
  const renameScope = (scopeKey, title) => manageScope(scopeKey, { title });
  const deleteScope = async (frame) => {
    const isAccepted = await confirm({
      title: `Delete ${frame.title}?`,
      message: `This deletes the scope and its ${frame.document.frame.tracks.length} routes. Other scopes stay unchanged.`,
      confirmLabel: "Delete scope",
    });
    if (isAccepted) await manageScope(frame.key, { remove: true });
  };
  const updateDraftScopeName = (title) => {
    setDraftScope((current) => ({ ...current, title }));
  };
  const addScope = () => {
    setResolutionZoomEnabled(false);
    setDraftScope({
      key: `scope-${crypto.randomUUID()}`,
      title: `Scope ${scopeEntries.length + 1}`,
    });
    setEditSharedFrame(false);
    setFrameDirty(true);
    setFrameLocked(false);
    setExploreFrameState((current) => ({
      ...current, articleIds: [], visibleArticleCount: 0, visibleStationCount: 0,
    }));
  };

  return {
    addScope, deleteScope, isResolutionEditingDisabled, renameScope,
    requestResolutionChange, selectContextElement, updateDraftScopeName,
  };
}
