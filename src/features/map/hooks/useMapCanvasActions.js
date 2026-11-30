import { useCallback } from "react";

export function useMapCanvasActions({ actions, state }) {
  const {
    selectContextElement,
    setExplorePanelsVisible,
    setResolutionEditVersion,
    setResolutionRequest,
    setResolutionZoomEnabled,
    transitionToMode,
  } = actions;
  const { editSharedFrame, scopeCanvas } = state;

  const changeResolutionZoom = useCallback((isEnabled) => {
    if (isEnabled && scopeCanvas && !editSharedFrame) {
      selectContextElement("__shared__");
    }
    setResolutionZoomEnabled(isEnabled);
  }, [editSharedFrame, scopeCanvas, selectContextElement, setResolutionZoomEnabled]);
  const markResolutionEdited = useCallback(() => {
    setResolutionEditVersion((version) => version + 1);
  }, [setResolutionEditVersion]);
  const finishResolutionRequest = useCallback((requestId) => {
    setResolutionRequest((current) => current?.id === requestId ? null : current);
  }, [setResolutionRequest]);
  const beginRouteDrawing = useCallback(() => {
    transitionToMode("edit");
  }, [transitionToMode]);
  const toggleExplorePanels = useCallback(() => {
    setExplorePanelsVisible((isVisible) => !isVisible);
  }, [setExplorePanelsVisible]);

  return {
    beginRouteDrawing,
    changeResolutionZoom,
    finishResolutionRequest,
    markResolutionEdited,
    toggleExplorePanels,
  };
}
