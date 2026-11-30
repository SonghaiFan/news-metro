import { useState } from "react";

export function useWorkspacePresentationState() {
  const [isFeedCollapsed, setIsFeedCollapsed] = useState(false);
  const [areExplorePanelsVisible, setAreExplorePanelsVisible] = useState(true);
  const [mobileWorkspacePane, setMobileWorkspacePane] = useState("map");
  const [mapInteractionMode, setMapInteractionMode] = useState("preview-edit");

  return {
    areExplorePanelsVisible,
    isFeedCollapsed,
    mapInteractionMode,
    mobileWorkspacePane,
    setAreExplorePanelsVisible,
    setIsFeedCollapsed,
    setMapInteractionMode,
    setMobileWorkspacePane,
  };
}
