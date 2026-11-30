import { useFrameRequestLifecycle } from "@/features/map/hooks/useFrameRequestLifecycle";
import { useFrameTemplateCommit } from "@/features/map/hooks/useFrameTemplateCommit";

/** Coordinates frame compilation and external frame lifecycle requests. */
export function useArticleNodeFrameWorkflow({ actions, routeController, state }) {
  const {
    commitPathModel, dismissToast, onFrameEditDiscarded, onFrameLocked,
    onFrameRestored, setAddingTrack, setMapEditable, setPathModel, toast,
  } = actions;
  const {
    articleSetKey, articles, beginCustomTrackRequest, currentPathModel,
    discardFrameEditRequest, draftScope, editSharedFrame, editingScopeKey,
    latestPathModelRef, mapViewRef, renderSurface, resetFrameRequest,
    restoreFrameRequest, setAsideModelRef, templateRequest, verticalTime,
  } = state;
  const applyFrameTemplate = useFrameTemplateCommit({
    articleSetKey, articles, commitPathModel, currentPathModel, draftScope,
    editingScopeKey, latestPathModelRef, mapViewRef, onFrameLocked,
    rebuildMapWithRoutes: routeController.rebuildMapWithRoutes,
    rememberMapView: routeController.rememberMapView, setAddingTrack,
    setMapEditable, toast, verticalTime,
  });
  const lifecycle = useFrameRequestLifecycle({
    articleSetKey, beginCustomTrackRequest, commitPathModel, currentPathModel,
    discardFrameEditRequest, dismissToast, editSharedFrame, editingScopeKey,
    latestPathModelRef, mapViewRef, onFrameEditDiscarded, onFrameRestored,
    rememberMapView: routeController.rememberMapView, renderSurface,
    resetFrameRequest, restoreFrameRequest, setAddingTrack, setAsideModelRef,
    setMapEditable, setPathModel, templateRequest, verticalTime,
  });
  return { applyFrameTemplate, ...lifecycle };
}
