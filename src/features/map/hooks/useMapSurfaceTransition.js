import { useCallback, useEffect, useRef, useState } from "react";
import paper from "paper";
import { focusMetroMapOnProjectPoint } from "@/lib/map/metroflowView";
import { cameraStage } from "@/features/map/utils/frameCanvasHelpers";
import { CAMERA_MOTION_MS } from "@/components/ui/motion";

/** Owns renderer switching and camera continuity between Frame, Connect, and Explore. */
export function useMapSurfaceTransition({
  activePathModel,
  frameEditorViewRef,
  onInteractionModeChange,
  onMapRelationsChange,
  setMapEditable,
  mapEditable,
  surface,
}) {
  const [renderSurface, setRenderSurface] = useState(surface);
  const [surfaceHandoff, setSurfaceHandoff] = useState(null);
  const renderSurfaceRef = useRef(surface);
  const surfaceTransitionRef = useRef(0);
  const exploreSourceViewRef = useRef(null);
  const presentationSourceViewRef = useRef(null);
  const editableSurfaceRef = useRef(surface);
  const persistentCanvasRef = useRef(null);
  const [canvasOverlayHost, setCanvasOverlayHost] = useState(null);
  const [stationPicked, setStationPicked] = useState(false);
  const showPathMap = Boolean(activePathModel) && renderSurface !== "frame";
  const markStationPicked = useCallback(() => setStationPicked(true), []);

  useEffect(() => {
    const currentSurface = renderSurfaceRef.current;
    if (surface === currentSurface) return undefined;
    const transitionId = surfaceTransitionRef.current + 1;
    surfaceTransitionRef.current = transitionId;
    const currentStage = cameraStage(currentSurface);
    const nextStage = cameraStage(surface);
    const currentCamera = paper.view?.center && Number.isFinite(paper.view.zoom)
      ? { center: { x: paper.view.center.x, y: paper.view.center.y }, zoom: paper.view.zoom }
      : null;
    const commitSurface = () => {
      if (surfaceTransitionRef.current !== transitionId) return;
      renderSurfaceRef.current = surface;
      setRenderSurface(surface);
    };
    const editorHandoff = (currentStage === "frame" && nextStage === "connect")
      || (currentStage === "connect" && nextStage === "frame");
    if (editorHandoff) {
      // Scatter and route renderers reuse the same DOM canvas but rebuild the
      // Paper project. Hand the outgoing camera to the incoming renderer so a
      // renderer swap cannot also become an unintended camera move.
      setSurfaceHandoff(currentCamera ? { surface, view: currentCamera } : null);
      // The canvas does not animate here. Routes should read as new ink
      // appearing on the same sheet, with no flash or brightness change.
      commitSurface();
      let clearFrame;
      const retainFrame = window.requestAnimationFrame(() => {
        clearFrame = window.requestAnimationFrame(() => setSurfaceHandoff(null));
      });
      return () => {
        window.cancelAnimationFrame(retainFrame);
        if (clearFrame !== undefined) window.cancelAnimationFrame(clearFrame);
      };
    }
    setSurfaceHandoff(null);
    if (currentStage !== "present" && nextStage === "present") {
      presentationSourceViewRef.current = currentCamera;
      commitSurface();
      return undefined;
    }
    if (currentStage === "present") {
      const frameEditorView = frameEditorViewRef.current;
      const resetCamera = nextStage === "frame"
        ? frameEditorView
        : presentationSourceViewRef.current ?? frameEditorView;
      commitSurface();
      if (!resetCamera?.center || !Number.isFinite(resetCamera.zoom)) return undefined;
      // Leaving Present used to cut the camera back in a single frame, which is
      // why going forward felt smooth and coming back did not. Glide it instead,
      // on the same curve the other backward moves already use.
      const restoreFrame = window.requestAnimationFrame(() => {
        focusMetroMapOnProjectPoint(resetCamera.center, {
          zoom: resetCamera.zoom,
          exactZoom: true,
          duration: CAMERA_MOTION_MS,
          easing: "in-out",
        });
      });
      return () => window.cancelAnimationFrame(restoreFrame);
    }
    if (currentStage !== "explore" && currentStage !== "present" && nextStage === "explore") {
      exploreSourceViewRef.current = currentCamera;
      commitSurface();
      return undefined;
    }
    const frameEditorView = frameEditorViewRef.current;
    const resetCamera = currentStage === "explore" && nextStage === "connect"
      ? exploreSourceViewRef.current ?? frameEditorView
      : ["connect", "explore"].includes(currentStage) && nextStage === "frame"
        ? frameEditorView
        : null;
    if (resetCamera?.center && Number.isFinite(resetCamera.zoom) && currentCamera) {
      const finishTimer = window.setTimeout(commitSurface, CAMERA_MOTION_MS + 40);
      focusMetroMapOnProjectPoint(resetCamera.center, {
        zoom: resetCamera.zoom,
        exactZoom: true,
        duration: CAMERA_MOTION_MS,
        easing: "in-out",
        onComplete: () => {
          window.clearTimeout(finishTimer);
          commitSurface();
        },
      });
      return () => window.clearTimeout(finishTimer);
    }
    commitSurface();
    return undefined;
  }, [frameEditorViewRef, surface]);

  const interactionMode = renderSurface === "edit" && !showPathMap
    ? "route-draw"
    : !showPathMap ? "preview-edit" : mapEditable ? "edit" : "view";
  useEffect(() => { onInteractionModeChange?.(interactionMode); }, [interactionMode, onInteractionModeChange]);
  useEffect(() => {
    if (!showPathMap) onMapRelationsChange?.(null);
  }, [onMapRelationsChange, showPathMap]);
  useEffect(() => { setStationPicked(false); }, [renderSurface]);
  useEffect(() => {
    if (editableSurfaceRef.current === renderSurface) return;
    editableSurfaceRef.current = renderSurface;
    setMapEditable(renderSurface === "edit" && showPathMap);
  }, [renderSurface, setMapEditable, showPathMap]);

  return {
    canvasOverlayHost,
    interactionMode,
    markStationPicked,
    persistentCanvasRef,
    renderSurface,
    setCanvasOverlayHost,
    showPathMap,
    stationPicked,
    surfaceHandoffView: surfaceHandoff?.surface === renderSurface ? surfaceHandoff.view : null,
  };
}
