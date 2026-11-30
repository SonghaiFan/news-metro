import { useCallback, useRef } from "react";
import { frameDocumentToPathModel, requestFrameRoutes } from "@/lib/map/frameCompiler";

/** Owns adding, hiding, and deleting routes in the current frozen frame. */
export function useRouteEditing({
  articleSetKey,
  articles,
  commitPathModel,
  editingScopeKey,
  latestPathModelRef,
  rebuildMapWithRoutes,
  redrawingRoute,
  rememberMapView,
  setAddingTrack,
  setMapEditable,
  setRedrawingRoute,
  toast,
  verticalTime,
}) {
  const routeCommitBusyRef = useRef(false);
  const addTrackFromCurrentView = useCallback(async (candidate) => {
    if (routeCommitBusyRef.current) return false;
    const current = latestPathModelRef.current;
    if (!current?.frameDocument) return false;
    const isAddingToExistingMap = Boolean(current.tracks.length);
    routeCommitBusyRef.current = true;
    try {
      let document = candidate.document;
      if (!document) {
        const articleIds = [...new Set(candidate.pathDefinition.groups
          .flatMap((group) => group.articleIds))];
        document = await requestFrameRoutes(current.frameDocument, articles, [{
          key: redrawingRoute?.key ?? `drawn-${Date.now()}`,
          label: redrawingRoute?.label ?? `Route ${current.tracks.length + 1}`,
          select: { kind: "article_ids", articleIds },
          strategy: { kind: "article_order", direction: "ascending", maxStops: 0 },
        }], fetch, {
          append: true,
          ...(redrawingRoute ? { replaceKey: redrawingRoute.key } : {}),
          ...(editingScopeKey ? { frameKey: editingScopeKey } : {}),
        });
      }
      const model = frameDocumentToPathModel(document, articles, { verticalTime });
      rememberMapView(candidate.view);
      const tracks = model.tracks.map((track) => {
        const previous = current.tracks.find(({ id }) => id === track.id);
        return { ...track, hidden: previous?.hidden ?? false, color: previous?.color ?? track.color };
      });
      commitPathModel(rebuildMapWithRoutes({
        ...model,
        articleSetKey,
        view: candidate.view,
        frameEditor: current.frameEditor,
      }, tracks));
      setMapEditable(isAddingToExistingMap);
      setAddingTrack(false);
      setRedrawingRoute(null);
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not add this route.", { tone: "error" });
      return false;
    } finally {
      routeCommitBusyRef.current = false;
    }
  }, [articleSetKey, articles, editingScopeKey, latestPathModelRef, rebuildMapWithRoutes,
    redrawingRoute, rememberMapView, setAddingTrack, setMapEditable, setRedrawingRoute,
    toast, verticalTime]);

  const toggleRouteVisibility = useCallback((route) => {
    const hidden = !route.hidden;
    commitPathModel((current) => {
      if (!current || current.articleSetKey !== articleSetKey) return current;
      const routes = current.tracks.map((candidate) => candidate.id === route.id
        ? { ...candidate, hidden }
        : candidate);
      return rebuildMapWithRoutes(current, routes);
    });
    toast(`${route.label} ${hidden ? "hidden" : "shown"}.`, { tone: "success" });
  }, [articleSetKey, commitPathModel, rebuildMapWithRoutes, toast]);

  const deleteRoute = useCallback((routeId) => {
    commitPathModel((current) => {
      if (!current || current.articleSetKey !== articleSetKey) return current;
      return rebuildMapWithRoutes(
        current,
        current.tracks.filter((route) => route.id !== routeId),
      );
    });
  }, [articleSetKey, commitPathModel, rebuildMapWithRoutes]);

  return { addTrackFromCurrentView, deleteRoute, toggleRouteVisibility };
}
