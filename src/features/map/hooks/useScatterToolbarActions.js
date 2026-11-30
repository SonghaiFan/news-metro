import { useCallback } from "react";
import { zoomMetroMap } from "@/lib/map/metroflowView";

/** Adapts toolbar intent to the existing Paper camera and draft refs. */
export function useScatterToolbarActions({
  fitRef,
  onCancelAddTrack,
  onResolutionZoomChange,
  readOnlyPreview,
  removeLastDraftStationRef,
  resolutionEditingDisabled,
  resolutionZoomEnabled,
  resolutionZoomRef,
  setLassoActive,
  setSelectionShape,
}) {
  const chooseSelectionShape = useCallback((shape) => {
    setSelectionShape(shape);
    setLassoActive(true);
  }, [setLassoActive, setSelectionShape]);
  const changeResolutionZoom = useCallback((enabled) => {
    onResolutionZoomChange?.(enabled);
  }, [onResolutionZoomChange]);
  const zoom = useCallback((factor, event) => {
    if (!readOnlyPreview) {
      zoomMetroMap(factor);
      return;
    }
    resolutionZoomRef.current?.(
      factor,
      !resolutionEditingDisabled && (resolutionZoomEnabled || event.altKey),
      null,
      event.altKey,
    );
  }, [readOnlyPreview, resolutionEditingDisabled, resolutionZoomEnabled, resolutionZoomRef]);
  const fit = useCallback(() => fitRef.current?.(), [fitRef]);
  const undoDraftStation = useCallback(
    () => removeLastDraftStationRef.current?.(),
    [removeLastDraftStationRef],
  );

  return {
    cancelRoute: onCancelAddTrack,
    changeResolutionZoom,
    chooseSelectionShape,
    fit,
    undoDraftStation,
    zoom,
  };
}
