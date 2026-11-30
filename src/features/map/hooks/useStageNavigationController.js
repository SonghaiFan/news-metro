export function useStageNavigationController({ actions, refs, state }) {
  const {
    confirmLeavingDraftRoute,
    lockMap,
    setExploreFrameState,
    setExplorePanelsVisible,
    setFeedCollapsed,
    setFrameAxisPickPole,
    setMobileWorkspacePane,
    transitionToMode,
  } = actions;
  const { frameReturnModeRef, modeRef } = refs;
  const {
    activeScope,
    editSharedFrame,
    frameDirty,
    frameLocked,
    schemaDocument,
    scopeCanvas,
  } = state;

  const openStage = async (stage) => {
    if (!(await confirmLeavingDraftRoute())) return;
    if (stage === "read") {
      transitionToMode("read", () => {
        setFeedCollapsed(false);
        setMobileWorkspacePane("stories");
      });
      return;
    }
    if (stage === "frame") {
      if (scopeCanvas && !frameDirty) {
        const frame = editSharedFrame
          ? schemaDocument.map.sharedFrame?.frame ?? schemaDocument.frame
          : activeScope.document.frame;
        setExploreFrameState((current) => ({
          ...current,
          articleIds: frame.scope.articleIds,
          visibleArticleCount: frame.scope.articleIds.length,
          visibleStationCount: frame.stations.length,
        }));
      }
      setFrameAxisPickPole(null);
      if (["connect", "explore", "present"].includes(modeRef.current)) {
        frameReturnModeRef.current = modeRef.current;
      }
      transitionToMode("frame", () => {
        setMobileWorkspacePane("map");
        setFeedCollapsed(false);
      });
      return;
    }
    if (stage === "connect") {
      if (frameDirty || !frameLocked) {
        await lockMap();
        return;
      }
      transitionToMode("connect", () => {
        setMobileWorkspacePane("map");
        setFeedCollapsed(true);
      });
      return;
    }
    if (stage === "explore") {
      transitionToMode("explore", () => {
        setMobileWorkspacePane("map");
        setFeedCollapsed(true);
        setExplorePanelsVisible(true);
      });
      return;
    }
    if (stage === "present") {
      transitionToMode("present", () => {
        setMobileWorkspacePane("map");
        setFeedCollapsed(true);
        setExplorePanelsVisible(false);
      });
    }
  };
  const goHome = async () => {
    if (await confirmLeavingDraftRoute()) transitionToMode("create");
  };

  return { goHome, openStage };
}
