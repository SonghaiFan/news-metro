import { useEffect, useRef } from "react";
import { frameDocumentToPathModel } from "@/lib/map/frameCompiler";
import { userFacingError } from "@/lib/shared/userFacingError";

/** Synchronizes the route model with article, projection, cache, and scope inputs. */
export function usePathModelSynchronization({
  articleSetKey,
  articles,
  commitPathModel,
  mapProjectionRef,
  mapViewRef,
  onFrameLocked,
  onTemplateStateChange,
  pathModel,
  rebuildMapWithRoutes,
  rememberMapView,
  scopeDocumentUpdate,
  setAddingTrack,
  setMapEditable,
  setPathModel,
  templateRequest,
  toast,
  verticalTime,
}) {
  useEffect(() => {
    if (!pathModel || pathModel.articleSetKey === articleSetKey) return;
    mapViewRef.current = { articleSetKey, verticalTime, view: null };
    setPathModel(null);
    setAddingTrack(true);
    setMapEditable(true);
  }, [articleSetKey, mapViewRef, pathModel, setAddingTrack, setMapEditable,
    setPathModel, verticalTime]);

  const restoredPresetRequestRef = useRef(null);
  useEffect(() => {
    const requestKey = templateRequest?.cacheHit ? templateRequest.requestKey : null;
    if (!requestKey || restoredPresetRequestRef.current === requestKey) return;
    restoredPresetRequestRef.current = requestKey;
    try {
      const model = frameDocumentToPathModel(templateRequest.document, articles, { verticalTime });
      rememberMapView(model.view);
      setPathModel({ ...model, articleSetKey, frameEditor: null });
      setMapEditable(false);
      setAddingTrack(false);
      onFrameLocked?.(templateRequest.document, templateRequest.frameState);
    } catch (error) {
      restoredPresetRequestRef.current = null;
      toast(userFacingError(error), { id: "map-cache", tone: "error", duration: 6_000 });
      onTemplateStateChange?.(false);
    }
  }, [articleSetKey, articles, onFrameLocked, onTemplateStateChange, rememberMapView,
    setAddingTrack, setMapEditable, setPathModel, templateRequest?.cacheHit,
    templateRequest?.document, templateRequest?.frameState, templateRequest?.requestKey,
    toast, verticalTime]);

  useEffect(() => {
    if (mapProjectionRef.current === verticalTime) return;
    mapProjectionRef.current = verticalTime;
    mapViewRef.current = { articleSetKey, verticalTime, view: null };
    setPathModel((current) => current
      ? rebuildMapWithRoutes(current, current.tracks, { view: null })
      : current);
  }, [articleSetKey, mapProjectionRef, mapViewRef, rebuildMapWithRoutes,
    setPathModel, verticalTime]);

  const appliedScopeUpdateRef = useRef(null);
  useEffect(() => {
    if (!scopeDocumentUpdate || appliedScopeUpdateRef.current === scopeDocumentUpdate.key) return;
    appliedScopeUpdateRef.current = scopeDocumentUpdate.key;
    commitPathModel((current) => {
      const model = frameDocumentToPathModel(scopeDocumentUpdate.document, articles, { verticalTime });
      const routes = model.tracks.map((route) => {
        const previous = current?.tracks.find((oldRoute) => oldRoute.id === route.id);
        return {
          ...route,
          hidden: previous?.hidden ?? false,
          color: previous?.color ?? route.color,
        };
      });
      return rebuildMapWithRoutes({
        ...model,
        articleSetKey,
        view: mapViewRef.current.view ?? current?.view,
      }, routes);
    });
  }, [articleSetKey, articles, commitPathModel, mapViewRef, rebuildMapWithRoutes,
    scopeDocumentUpdate, verticalTime]);
}
