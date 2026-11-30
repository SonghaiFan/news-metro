export function useFrameTemplateStateChange({ actions, refs, state }) {
  const {
    setDraftScope,
    setEditSharedFrame,
    setExploreFrameState,
    setFeedCollapsed,
    setFrameCommitRequest,
    setFrameDirty,
    setMapWork,
    setMapWorkflowBusy,
    setPresetSource,
    setSelectedScopeKey,
    toast,
    transitionToMode,
  } = actions;
  const {
    activeMapSnapshotRef,
    mapWorkKindRef,
    previousSchemaChoiceRef,
  } = refs;
  const { coverageTotal, exploreFrameState, presetName } = state;

  return (isBusy) => {
    setMapWorkflowBusy(isBusy);
    if (isBusy) {
      setMapWork({
        kind: mapWorkKindRef.current,
        label: presetName,
        phase: "compute",
        stationCount: exploreFrameState.visibleStationCount || exploreFrameState.stationCount,
        storyCount: coverageTotal,
      });
      return;
    }

    setMapWork((current) => current?.phase === "compute" ? null : current);
    const previousSchemaChoice = previousSchemaChoiceRef.current;
    if (!previousSchemaChoice) return;

    previousSchemaChoiceRef.current = null;
    setPresetSource(previousSchemaChoice.presetSource);
    setFrameDirty(previousSchemaChoice.frameDirty);
    setDraftScope(previousSchemaChoice.draftScope);
    setSelectedScopeKey(previousSchemaChoice.selectedScopeKey);
    setEditSharedFrame(previousSchemaChoice.editSharedFrame);
    setExploreFrameState(previousSchemaChoice.exploreFrameState);
    activeMapSnapshotRef.current = previousSchemaChoice.activeMapSnapshot;
    setFrameCommitRequest(null);
    transitionToMode("read", () => setFeedCollapsed(false));
    toast("Could not open this schema. Choose another option or try again.", {
      tone: "error",
    });
  };
}
