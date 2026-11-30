import { useCallback } from "react";

export function useWorkflowPanelActions({ actions, state }) {
  const {
    confirmLeavingDraftRoute,
    requestResolutionChange,
    selectContextElement,
    setExplorePanelsVisible,
    setFeedCollapsed,
    setHoveredId,
    setSchemaEditorSection,
    setSuggestionRetry,
    transitionToMode,
  } = actions;
  const { editSharedFrame, scopeCanvas } = state;

  const retrySuggestions = useCallback(() => {
    setSuggestionRetry((count) => count + 1);
  }, [setSuggestionRetry]);
  const changeKeywords = useCallback(() => {
    transitionToMode("create");
  }, [transitionToMode]);
  const editSemanticSettings = useCallback(() => {
    if (scopeCanvas && !editSharedFrame) selectContextElement("__shared__");
  }, [editSharedFrame, scopeCanvas, selectContextElement]);
  const changeResolution = useCallback((value) => {
    requestResolutionChange({ value });
  }, [requestResolutionChange]);
  const finishRouteEditing = useCallback(async () => {
    if (!(await confirmLeavingDraftRoute())) return;
    transitionToMode("explore", () => {
      setFeedCollapsed(true);
      setExplorePanelsVisible(true);
    });
  }, [confirmLeavingDraftRoute, setExplorePanelsVisible, setFeedCollapsed, transitionToMode]);
  const openSchemaEditor = useCallback(() => {
    setSchemaEditorSection("frame");
  }, [setSchemaEditorSection]);
  const toggleExplorePanels = useCallback(() => {
    setExplorePanelsVisible((isVisible) => !isVisible);
  }, [setExplorePanelsVisible]);

  return {
    changeKeywords,
    changeResolution,
    editSemanticSettings,
    finishRouteEditing,
    openSchemaEditor,
    retrySuggestions,
    setHoveredId,
    toggleExplorePanels,
  };
}
