import { useCallback, useEffect } from "react";
import { createDisplayPathDefinition, createOrderedDisplayPath } from "@/lib/map/displayPath";

/** Owns route-draft submission and its keyboard shortcuts. */
export function useRouteDraftControls({
  draftCount,
  draftStationOrderRef,
  existingTrackCount,
  frameRef,
  frameSemantic,
  onCancelAddTrack,
  onFindPath,
  readOnlyPreview,
  removeLastDraftStationRef,
  setPathMessage,
}) {
  const submitTrack = useCallback((path, stations, view) => {
    onFindPath({
      pathDefinition: createDisplayPathDefinition(path),
      view,
      stationCount: path.stations.length,
      frame: {
        scopeArticleIds: stations.flatMap((station) => station.members.map(({ article }) => article.id)),
        scopeStationCount: stations.length,
        resolution: {
          zoom: view?.resolutionZoom ?? view?.zoom ?? 1,
          bucket: Math.round(Math.log(Math.max(0.1, view?.resolutionZoom ?? view?.zoom ?? 1)) / Math.log(1.12)),
        },
        semantic: frameSemantic,
      },
    });
  }, [frameSemantic, onFindPath]);

  const createTrack = useCallback(() => {
    const { stations, view } = frameRef.current;
    const path = createOrderedDisplayPath(stations, draftStationOrderRef.current);
    if (path.stations.length < 2) {
      setPathMessage("Select at least two visible stations in travel order.");
      return;
    }
    submitTrack(path, stations, view);
  }, [draftStationOrderRef, frameRef, setPathMessage, submitTrack]);

  const clearDraftStations = useCallback(() => {
    const removeLast = removeLastDraftStationRef.current;
    if (!removeLast) return;
    [...draftStationOrderRef.current].reverse().forEach(() => removeLast());
  }, [draftStationOrderRef, removeLastDraftStationRef]);

  useEffect(() => {
    if (readOnlyPreview) return undefined;
    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement
        && event.target.closest("input, textarea, select, [contenteditable=\"true\"]")) return;
      if (event.key === "Enter" && draftCount >= 2) {
        event.preventDefault();
        createTrack();
        return;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        if (!draftCount) return;
        event.preventDefault();
        removeLastDraftStationRef.current?.();
        return;
      }
      if (event.key !== "Escape") return;
      if (draftCount) {
        event.preventDefault();
        clearDraftStations();
        setPathMessage("");
      } else if (existingTrackCount) {
        event.preventDefault();
        onCancelAddTrack?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearDraftStations, createTrack, draftCount, existingTrackCount, onCancelAddTrack,
    readOnlyPreview, removeLastDraftStationRef, setPathMessage]);

  return { clearDraftStations, createTrack };
}
