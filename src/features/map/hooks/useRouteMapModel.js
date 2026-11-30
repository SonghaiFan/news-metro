import { useCallback } from "react";
import { frameDocumentToPathModel } from "@/lib/map/frameCompiler";
import { buildRouteMapModel } from "@/features/map/utils/buildRouteMapModel";

/** Builds route renderer models and restores their detached history snapshots. */
export function useRouteMapModel({
  articleById,
  articleSetKey,
  articles,
  latestPathModelRef,
  mapViewRef,
  nodes,
  restorePathModelSnapshotRef,
  setAddingTrack,
  setMapEditable,
  setPathModel,
  verticalTime,
}) {
  const rememberMapView = useCallback((view) => {
    if (!view?.center || !Number.isFinite(view.zoom)) return;
    mapViewRef.current = {
      articleSetKey,
      verticalTime,
      view: {
        center: { x: view.center.x, y: view.center.y },
        zoom: view.zoom,
        ...(Number.isFinite(view.resolutionZoom)
          ? { resolutionZoom: view.resolutionZoom }
          : {}),
      },
    };
  }, [articleSetKey, mapViewRef, verticalTime]);

  const rebuildMapWithRoutes = useCallback((current, routes, {
    view = current?.view ?? null,
    revealRouteIds = [],
  } = {}) => buildRouteMapModel({
    articleById,
    articleSetKey,
    current,
    nodes,
    revealRouteIds,
    routes,
    verticalTime,
    view,
  }), [articleById, articleSetKey, nodes, verticalTime]);

  const restorePathModelSnapshot = useCallback((snapshot) => {
    if (!snapshot) {
      latestPathModelRef.current = null;
      setPathModel(null);
      setMapEditable(true);
      setAddingTrack(true);
      return;
    }
    const model = frameDocumentToPathModel(snapshot.frameDocument, articles, { verticalTime });
    const restored = rebuildMapWithRoutes({
      ...model,
      articleSetKey,
      view: snapshot.view,
      frameEditor: snapshot.frameEditor,
    }, snapshot.tracks, {
      view: snapshot.view,
      revealRouteIds: snapshot.revealTrackIds,
    });
    latestPathModelRef.current = restored;
    setPathModel(restored);
    rememberMapView(snapshot.view);
    setMapEditable(true);
    setAddingTrack(false);
  }, [articleSetKey, articles, latestPathModelRef, rebuildMapWithRoutes, rememberMapView,
    setAddingTrack, setMapEditable, setPathModel, verticalTime]);
  restorePathModelSnapshotRef.current = restorePathModelSnapshot;

  return { rebuildMapWithRoutes, rememberMapView };
}
