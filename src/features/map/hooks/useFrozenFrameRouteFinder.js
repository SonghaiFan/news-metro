import { useCallback, useEffect, useRef, useState } from "react";
import { ROUTE_FINDER_DEFINITIONS } from "@/domain/routeFinders";
import { createDisplayPathDefinition, resolveDisplayPath } from "@/lib/map/displayPath";
import { frameDocumentToPathModel, requestFrameRoutes } from "@/lib/map/frameCompiler";
import { userFacingError } from "@/lib/shared/userFacingError";

/** Finds and commits an automatic route within the immutable frame. */
export function useFrozenFrameRouteFinder({
  addTrackFromCurrentView, articles, compiledFrame, currentPathModel,
  editingScopeKey, findRouteRequest, lockedScatterStations, mapViewRef,
  onMapWorkChange, toast, verticalTime,
}) {
  const [findingTrack, setFindingTrack] = useState(false);
  const findRoute = useCallback(async (requestedStrategy) => {
    const defaultFinder = ROUTE_FINDER_DEFINITIONS.find((finder) =>
      finder.default && finder.input === "scope"
    ) ?? ROUTE_FINDER_DEFINITIONS.find((finder) => finder.input === "scope");
    const strategy = requestedStrategy?.kind
      ? requestedStrategy
      : { ...defaultFinder.defaults, kind: defaultFinder.id };
    if (!compiledFrame || !lockedScatterStations?.length || findingTrack) return;
    setFindingTrack(true);
    onMapWorkChange?.({ kind: "route", phase: "compute", stationCount: lockedScatterStations.length });
    toast("Finding a route through the current stations…", {
      id: "route-workflow", tone: "progress", duration: 0,
    });
    let isDrawing = false;
    try {
      const routedDocument = await requestFrameRoutes(currentPathModel.frameDocument, articles, [{
        key: `found-${Date.now()}`,
        label: `Route ${currentPathModel.tracks.length + 1}`,
        select: { kind: "all" },
        strategy,
      }], fetch, { append: true, ...(editingScopeKey ? { frameKey: editingScopeKey } : {}) });
      if (routedDocument.frame.tracks.length <= currentPathModel.tracks.length) {
        throw new Error(routedDocument.provenance.routeWarnings?.join(" ")
          || "No route could be built inside this frame.");
      }
      const routedModel = frameDocumentToPathModel(routedDocument, articles, { verticalTime });
      const route = routedModel.tracks.find((track) =>
        !currentPathModel.tracks.some((existing) => existing.id === track.id)
      );
      const path = route
        ? resolveDisplayPath(lockedScatterStations, route.pathDefinition)
        : { stations: [] };
      if (path.stations.length < 2) {
        toast("No route was found between these stations. Zoom out to include more stations, or draw the route yourself.", {
          id: "route-workflow", tone: "error",
        });
        return;
      }
      isDrawing = true;
      onMapWorkChange?.({ kind: "route", phase: "draw", stationCount: lockedScatterStations.length });
      await addTrackFromCurrentView({
        document: routedDocument,
        pathDefinition: createDisplayPathDefinition(path),
        view: {
          ...(mapViewRef.current.view ?? currentPathModel?.view ?? {}),
          resolutionZoom: compiledFrame.resolution.zoom,
        },
        stationCount: path.stations.length,
        frame: {
          scopeArticleIds: compiledFrame.scope.articleIds,
          scopeStationCount: lockedScatterStations.length,
          resolution: compiledFrame.resolution,
          semantic: {
            key: `${compiledFrame.template.id}@${compiledFrame.template.version}`,
            kind: compiledFrame.axes.y.kind,
            upper: compiledFrame.axes.y.upper ?? null,
            lower: compiledFrame.axes.y.lower ?? null,
          },
        },
      });
      toast("Route added to the map.", { id: "route-workflow", tone: "success" });
    } catch (error) {
      toast(userFacingError(error), { id: "route-workflow", tone: "error", duration: 6_000 });
    } finally {
      setFindingTrack(false);
      if (!isDrawing) onMapWorkChange?.(null);
    }
  }, [addTrackFromCurrentView, articles, compiledFrame, currentPathModel, editingScopeKey,
    findingTrack, lockedScatterStations, mapViewRef, onMapWorkChange, toast, verticalTime]);

  const requestRef = useRef(findRouteRequest);
  useEffect(() => {
    if (!findRouteRequest) {
      requestRef.current = 0;
      return;
    }
    if (requestRef.current === findRouteRequest) return;
    requestRef.current = findRouteRequest;
    findRoute(findRouteRequest.strategy);
  }, [findRoute, findRouteRequest]);

  return { findRoute, findingTrack };
}
