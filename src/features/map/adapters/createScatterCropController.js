import paper from "paper";
import { cropFrameAroundPoints } from "@/lib/map/cropFrame";
import { MINOR_RADIUS } from "@/lib/map/displayResolution";
import {
  focusMetroMapOnProjectPoint,
  stopMetroCameraAnimations,
} from "@/lib/map/metroflowView";

/** Owns crop fitting, coordinate conversion, and delayed recentering. */
export function createScatterCropController({
  cropChangeRef,
  cropControlRef,
  cropEditedRef,
  cropFrameRef,
  cropRootRef,
  fitInitialCropToArticles,
  frameController,
  frameIdleRecenterRef,
  frameRef,
  nodesRef,
  onFrameEditRef,
  readOnlyPreview,
  selectedScopeRef,
  setInitialCropReady,
}) {
  let cropFitFrame = null;
  let recenterTimer = null;

  const syncToProjectBounds = (projectBounds) => {
    const { surface } = frameController.cropViewports();
    const surfaceWidth = surface.right - surface.left;
    const surfaceHeight = surface.bottom - surface.top;
    if (surfaceWidth <= 0 || surfaceHeight <= 0) return;
    const topLeft = paper.view.projectToView(projectBounds.topLeft);
    const bottomRight = paper.view.projectToView(projectBounds.bottomRight);
    const left = Math.min(topLeft.x, bottomRight.x);
    const top = Math.min(topLeft.y, bottomRight.y);
    const right = Math.max(topLeft.x, bottomRight.x);
    const bottom = Math.max(topLeft.y, bottomRight.y);
    const nextFrame = {
      left: Math.max(0, Math.min(1, (left - surface.left) / surfaceWidth)),
      top: Math.max(0, Math.min(1, (top - surface.top) / surfaceHeight)),
      right: Math.max(0, Math.min(1, (right - surface.left) / surfaceWidth)),
      bottom: Math.max(0, Math.min(1, (bottom - surface.top) / surfaceHeight)),
    };
    cropFrameRef.current = nextFrame;
    cropControlRef.current?.setFrame(nextFrame);
  };
  const currentProjectBounds = () => {
    if (!readOnlyPreview) return null;
    const { frame } = frameController.cropViewports();
    return new paper.Rectangle(
      paper.view.viewToProject(new paper.Point(frame.left, frame.top)),
      paper.view.viewToProject(new paper.Point(frame.right, frame.bottom)),
    );
  };
  const savedProjectBounds = (camera, frame = cropFrameRef.current) => {
    if (!readOnlyPreview || !camera?.center || !Number.isFinite(camera.zoom)) return null;
    const width = Number(camera.viewport?.width);
    const height = Number(camera.viewport?.height);
    if (!(width > 0) || !(height > 0)) return null;
    const toProject = (viewX, viewY) => new paper.Point(
      camera.center.x + (viewX - width / 2) / camera.zoom,
      camera.center.y + (viewY - height / 2) / camera.zoom,
    );
    return new paper.Rectangle(
      toProject(frame.left * width, frame.top * height),
      toProject(frame.right * width, frame.bottom * height),
    );
  };
  const fitToArticles = () => {
    cropFitFrame = null;
    if (!fitInitialCropToArticles || cropEditedRef.current || !nodesRef.current.length) return;
    const nextFrame = cropFrameAroundPoints(
      nodesRef.current.map(({ point }) => paper.view.projectToView(point)),
      frameController.cropViewports().surface,
      MINOR_RADIUS + 2,
      0,
    );
    if (!nextFrame) return;
    cropFrameRef.current = nextFrame;
    frameRef.current = { ...frameRef.current, crop: { ...nextFrame } };
    cropControlRef.current?.setFrame(nextFrame);
    setInitialCropReady(true);
    onFrameEditRef.current?.();
  };
  const scheduleArticleFit = () => {
    if (selectedScopeRef.current || !fitInitialCropToArticles || cropEditedRef.current) return;
    if (cropFitFrame !== null) cancelAnimationFrame(cropFitFrame);
    cropFitFrame = requestAnimationFrame(fitToArticles);
  };
  const update = (nextFrame, root) => {
    cropFrameRef.current = nextFrame;
    cropRootRef.current = root;
    frameController.refresh();
  };
  cropChangeRef.current = update;

  const recenter = () => {
    recenterTimer = null;
    const projectBounds = currentProjectBounds();
    if (!projectBounds || projectBounds.width <= 0 || projectBounds.height <= 0) return;
    focusMetroMapOnProjectPoint(projectBounds.center, {
      zoom: paper.view.zoom,
      exactZoom: true,
      duration: 640,
      easing: "in-out",
      onFrame: () => syncToProjectBounds(projectBounds),
      onComplete: () => syncToProjectBounds(projectBounds),
    });
  };
  const scheduleRecenter = () => {
    if (!readOnlyPreview) return;
    stopMetroCameraAnimations();
    if (recenterTimer !== null) clearTimeout(recenterTimer);
    recenterTimer = window.setTimeout(recenter, 700);
  };
  const cancelRecenter = () => {
    if (recenterTimer !== null) clearTimeout(recenterTimer);
    recenterTimer = null;
  };
  frameIdleRecenterRef.current = scheduleRecenter;

  const destroy = () => {
    if (cropFitFrame !== null) cancelAnimationFrame(cropFitFrame);
    cancelRecenter();
    if (cropChangeRef.current === update) cropChangeRef.current = null;
    if (frameIdleRecenterRef.current === scheduleRecenter) frameIdleRecenterRef.current = null;
  };

  return {
    cancelRecenter,
    currentProjectBounds,
    destroy,
    savedProjectBounds,
    scheduleArticleFit,
    syncToProjectBounds,
  };
}
