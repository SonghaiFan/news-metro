import { useCallback } from "react";

/** Owns stage navigation commands for framing and route creation. */
export function useMapStageActions({
  confirm,
  draftStopCount,
  frameCommitRequest,
  frameDirty,
  frameLocked,
  frameReturnModeRef,
  mapWorkflowBusy,
  mode,
  modeRef,
  setCustomTrackRequest,
  setFeedCollapsed,
  setFindRouteRequest,
  setFrameAxisPickPole,
  setFrameCommitRequest,
  setFrameDirty,
  setMobileWorkspacePane,
  setPresetSource,
  transitionToMode,
}) {
  const confirmLeavingDraftRoute = useCallback(async () => {
    if (mode !== "edit" || !draftStopCount) return true;
    return confirm({
      title: "Discard the route you are drawing?",
      message: `${draftStopCount} ${draftStopCount === 1 ? "stop has" : "stops have"} been added, but the route is not created yet. Press Enter on the map to keep it.`,
      confirmLabel: "Discard route",
      cancelLabel: "Keep drawing",
    });
  }, [confirm, draftStopCount, mode]);
  // Frame is the only map stage that keeps the Read list on screen, and it is
  // where the reader checks which articles the context actually covers. Arrive
  // there with the list open; collapsing it afterwards stays the reader's call.
  const showMapWorkspace = useCallback((stage) => {
    setMobileWorkspacePane("map");
    setFeedCollapsed(stage !== "frame");
  }, [setFeedCollapsed, setMobileWorkspacePane]);
  const beginScratchFrame = useCallback(() => {
    setFrameCommitRequest(null);
    setFrameAxisPickPole(null);
    if (!frameLocked) {
      setPresetSource(null);
      setFrameDirty(true);
    }
    if (frameLocked && ["connect", "explore", "present"].includes(modeRef.current)) {
      frameReturnModeRef.current = modeRef.current;
    }
    transitionToMode("frame", () => showMapWorkspace("frame"));
  }, [frameLocked, frameReturnModeRef, modeRef, setFrameAxisPickPole,
    setFrameCommitRequest, setFrameDirty, setPresetSource, showMapWorkspace, transitionToMode]);
  const beginCustomRoute = useCallback(() => {
    if (!frameLocked) return;
    transitionToMode("edit", () => setCustomTrackRequest((current) => current + 1));
  }, [frameLocked, setCustomTrackRequest, transitionToMode]);
  const findAutomaticRoute = useCallback((strategy) => {
    if (mapWorkflowBusy || !frameLocked) return;
    setFindRouteRequest({ key: crypto.randomUUID(), strategy });
  }, [frameLocked, mapWorkflowBusy, setFindRouteRequest]);

  return {
    beginCustomRoute,
    beginScratchFrame,
    confirmLeavingDraftRoute,
    findAutomaticRoute,
  };
}
