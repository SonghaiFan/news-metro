import { useEffect } from "react";
import paper from "paper";
import {
  findMetroFocusStations,
  findMetroTravelRoute,
  startMetroTravelAnimation,
  stopMetroFocusAnimation,
} from "@/lib/map/metroflowView";

export function useNarrativeFocus({
  appRef,
  applyMapHighlight,
  editableRef,
  focusArticleId,
  focusNodeId,
  focusRequestId,
  focusShouldTravel,
  focusStationId,
  focusTravelTrackIds,
  focusRef,
  onTravelArriveRef,
  visitedStationRef,
}) {
  useEffect(() => {
    const map = appRef.current?.map;
    if (!map) return undefined;
    const focus = focusArticleId || focusNodeId || focusStationId
      ? { articleId: focusArticleId, nodeId: focusNodeId, stationId: focusStationId }
      : null;
    focusRef.current = focus;
    if (!focus) return undefined;

    const stationCandidates = findMetroFocusStations(map, focus);
    let station = stationCandidates[0] ?? null;
    const previousStation = visitedStationRef.current;
    const route = station && previousStation
      ? findMetroTravelRoute(map, previousStation, stationCandidates, { trackIds: focusTravelTrackIds })
      : null;
    if (route?.destination) station = route.destination;

    applyMapHighlight(map);
    paper.view.update();
    if (editableRef.current || !station) return undefined;
    if (!focusShouldTravel) {
      visitedStationRef.current = station;
      return undefined;
    }
    if (!previousStation) visitedStationRef.current = station;
    const stopTravel = startMetroTravelAnimation(route ?? {
      origin: previousStation,
      destination: station,
      steps: [],
      totalLength: 0,
    }, {
      onArrive: (destination) => {
        if (destination?.position) visitedStationRef.current = destination;
        onTravelArriveRef.current?.(focus, destination, focusRequestId);
      },
    });
    return () => {
      stopMetroFocusAnimation();
      stopTravel?.();
    };
  // External selection updates Paper.js without rebuilding the map surface.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequestId]);
}
