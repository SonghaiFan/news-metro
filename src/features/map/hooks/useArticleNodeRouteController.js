import { useCallback, useMemo } from "react";
import { reprojectFrozenMapSemantics } from "@/lib/map/frozenSemanticFrame";
import { useFrozenFrameRouteFinder } from "@/features/map/hooks/useFrozenFrameRouteFinder";
import { usePathArticleInteractions } from "@/features/map/hooks/usePathArticleInteractions";
import { usePathModelSynchronization } from "@/features/map/hooks/usePathModelSynchronization";
import { useRouteEditing } from "@/features/map/hooks/useRouteEditing";
import { useRouteManagement } from "@/features/map/hooks/useRouteManagement";
import { useRouteMapModel } from "@/features/map/hooks/useRouteMapModel";

/** Coordinates route-model operations while focused hooks retain each responsibility. */
export function useArticleNodeRouteController({ actions, state }) {
  const {
    commitPathModel, confirm, markStationPicked, onFrameLocked, onHoverArticles,
    onMapWorkChange, onOpen, onRouteDrawRequest, onSelect, onTemplateStateChange,
    setAddingTrack, setMapEditable, setPathModel, setRedrawingRoute, toast,
  } = actions;
  const {
    activePathModel, articleById, articleSetKey, articles, compiledFrame,
    currentPathModel, editingScopeKey, findRouteRequest, latestPathModelRef,
    lockedScatterStations, mapProjectionRef, mapViewRef, nodes, pathModel,
    redrawingRoute, restorePathModelSnapshotRef, scopeDocumentUpdate,
    templateRequest, verticalTime,
  } = state;
  const pathArticlesByNodeId = useMemo(() => new Map(
    (activePathModel?.articleData?.nodes ?? []).map((node) => [node.id, node.articles ?? []]),
  ), [activePathModel]);
  const { rebuildMapWithRoutes, rememberMapView } = useRouteMapModel({
    articleById, articleSetKey, articles, latestPathModelRef, mapViewRef, nodes,
    restorePathModelSnapshotRef, setAddingTrack, setMapEditable, setPathModel, verticalTime,
  });
  usePathModelSynchronization({
    articleSetKey, articles, commitPathModel, mapProjectionRef, mapViewRef,
    onFrameLocked, onTemplateStateChange, pathModel, rebuildMapWithRoutes,
    rememberMapView, scopeDocumentUpdate, setAddingTrack, setMapEditable,
    setPathModel, templateRequest, toast, verticalTime,
  });
  const {
    addTrackFromCurrentView,
    deleteRoute,
    toggleRouteVisibility,
  } = useRouteEditing({
    articleSetKey, articles, commitPathModel, editingScopeKey, latestPathModelRef,
    rebuildMapWithRoutes, redrawingRoute, rememberMapView, setAddingTrack,
    setMapEditable, setRedrawingRoute, toast, verticalTime,
  });
  const { findingTrack } = useFrozenFrameRouteFinder({
    addTrackFromCurrentView, articles, compiledFrame, currentPathModel,
    editingScopeKey, findRouteRequest, lockedScatterStations, mapViewRef,
    onMapWorkChange, toast, verticalTime,
  });
  const reprojectSemanticFrame = useCallback((map) =>
    reprojectFrozenMapSemantics(map, nodes), [nodes]);
  const interactions = usePathArticleInteractions({
    articleById,
    onArticleInteraction: markStationPicked,
    onHoverArticles,
    onOpen,
    onSelect,
    pathArticlesByNodeId,
  });
  const routeManagement = useRouteManagement({
    activePathModel, commitPathModel, confirm, currentPathModel, deleteRoute,
    editingScopeKey, onRouteDrawRequest, rebuildMapWithRoutes, setAddingTrack,
    setRedrawingRoute, toast, toggleRouteVisibility,
  });
  const cancelAddTrack = useCallback(() => {
    setRedrawingRoute(null);
    setMapEditable(true);
    setAddingTrack(false);
  }, [setAddingTrack, setMapEditable, setRedrawingRoute]);

  return {
    addTrackFromCurrentView,
    cancelAddTrack,
    findingTrack,
    rebuildMapWithRoutes,
    rememberMapView,
    reprojectSemanticFrame,
    routeManagement,
    ...interactions,
  };
}
