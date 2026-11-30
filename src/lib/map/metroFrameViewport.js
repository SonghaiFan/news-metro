import paper from "paper";
import {
  constrainViewport,
  createViewportConstraint,
  resizeConstrainedViewport,
  viewportRectForConstraint,
} from "@/lib/context/viewportConstraint.js";

export function createMetroFrameViewport({ notifyViewChange }) {
  let constraint = null;

  const constrain = () => {
    if (!constraint || !paper.view?.center || !paper.view?.viewSize) return;
    const camera = constrainViewport({
      center: paper.view.center,
      zoom: paper.view.zoom,
    }, paper.view.viewSize, constraint);
    paper.view.center = new paper.Point(camera.center.x, camera.center.y);
    paper.view.zoom = camera.zoom;
  };

  return {
    clear() {
      constraint = null;
    },
    constrain,
    restore(camera, previousSize) {
      if (!camera?.center || !Number.isFinite(camera.zoom) || !paper.view?.viewSize) return;
      const nextCamera = constraint
        ? resizeConstrainedViewport(camera, previousSize, paper.view.viewSize, constraint)
        : camera;
      paper.view.center = new paper.Point(nextCamera.center.x, nextCamera.center.y);
      paper.view.zoom = nextCamera.zoom;
      constrain();
    },
    screenRect() {
      if (!constraint || !paper.view?.center || !paper.view?.viewSize) return null;
      return viewportRectForConstraint({
        center: paper.view.center,
        zoom: paper.view.zoom,
      }, paper.view.viewSize, constraint);
    },
    set(camera, { preserveCamera = false } = {}) {
      const capturedSize = camera?.viewport ?? paper.view?.viewSize;
      constraint = createViewportConstraint(camera, capturedSize);
      const fittedCamera = constraint && paper.view?.viewSize
        ? resizeConstrainedViewport(camera, capturedSize, paper.view.viewSize, constraint)
        : camera;
      if (!preserveCamera && fittedCamera?.center && Number.isFinite(fittedCamera.zoom)) {
        paper.view.center = new paper.Point(fittedCamera.center.x, fittedCamera.center.y);
        paper.view.zoom = fittedCamera.zoom;
      }
      constrain();
      paper.view?.update();
      notifyViewChange({ source: "frame-lock" });
    },
  };
}
