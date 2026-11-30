import { useEffect } from "react";
import paper from "paper";
import { createScatterCanvasRuntime } from "@/features/map/adapters/createScatterCanvasRuntime";
import {
  clearMetroFrameViewport,
  clearMetroMapHover,
  stopMetroCameraAnimations,
} from "@/lib/map/metroflowView";

/** Mounts the imperative Paper runtime behind the scatter React shell. */
export function useScatterCanvasRuntime(controller, config) {
  const { externalCanvasRef, layoutGrid, nodes } = config;
  useEffect(() => {
    const canvas = controller.refs.canvasRef.current;
    if (!canvas) return undefined;
    clearMetroFrameViewport();
    const isReusingPaperSurface = Boolean(
      externalCanvasRef && paper.view?.element === canvas,
    );
    const outgoingCamera = isReusingPaperSurface && paper.view?.center
      ? { center: paper.view.center.clone(), zoom: paper.view.zoom }
      : null;
    if (!isReusingPaperSurface) paper.setup(canvas);
    else paper.project.clear();
    paper.view.autoUpdate = false;
    controller.refs.nodesRef.current = nodes;
    const destroyRuntime = createScatterCanvasRuntime({
      canvas,
      config,
      controller,
      outgoingCamera,
    });
    return () => {
      destroyRuntime();
      stopMetroCameraAnimations();
      clearMetroFrameViewport();
      clearMetroMapHover();
      controller.refs.onHoverArticlesRef.current?.([]);
      if (!externalCanvasRef) paper.project.clear();
    };
  }, [
    externalCanvasRef, config.lockedResolutionZoom, config.lockedStations,
    config.lockedViewport, layoutGrid, nodes, config.readOnlyPreview,
    config.verticalTime, config.eligibleStationIds, config.contextOtherArticleIds,
    config.contextScopeMemberships, config.preserveEditorCamera,
  ]);
}
