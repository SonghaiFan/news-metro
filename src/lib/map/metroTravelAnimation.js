import paper from "paper";
import { mapDebug } from "@/lib/shared/mapDebug";
import {
  CURRENT_POSITION_DOT_DIAMETER,
  DEFAULT_STATION_RADIUS,
} from "@/metroflow/utils/visualScale.js";
import { interpolateTravelCamera, travelCameraTarget } from "./travelCamera.js";

const MIN_ZOOM = 0.1;
const CURRENT_POSITION_RADIUS_RATIO = (CURRENT_POSITION_DOT_DIAMETER / 2) / DEFAULT_STATION_RADIUS;

function pointAtRouteDistance(route, distance) {
  let remaining = Math.max(0, distance);
  for (const step of route.steps) {
    if (remaining <= step.length) {
      const progress = step.length ? remaining / step.length : 1;
      if (step.kind === "segment") {
        const offset = step.startOffset + (step.endOffset - step.startOffset) * progress;
        return step.path.getPointAt(offset) ?? step.to.position;
      }
      return step.startPoint.add(step.endPoint.subtract(step.startPoint).multiply(progress));
    }
    remaining -= step.length;
  }
  return route.destination.position;
}

function stationMarkerMetrics(station) {
  const pathRadius = station?.path?.bounds?.width / 2;
  const styleRadius = station?.style?.stationRadius;
  const radius = Number.isFinite(pathRadius) && pathRadius > 0
    ? pathRadius
    : Number.isFinite(styleRadius) && styleRadius > 0 ? styleRadius : DEFAULT_STATION_RADIUS;
  const pathStrokeWidth = station?.path?.strokeWidth;
  const styleStrokeWidth = station?.style?.strokeWidth;
  const strokeWidth = Number.isFinite(pathStrokeWidth)
    ? pathStrokeWidth
    : Number.isFinite(styleStrokeWidth) ? styleStrokeWidth : 2;
  return { radius, strokeWidth, coreRadius: radius * CURRENT_POSITION_RADIUS_RATIO };
}

export function createMetroTravelAnimation({
  constrainView,
  notifyViewChange,
  stopFocusAnimation,
  stopTrackRevealAnimation,
}) {
  let animationFrame = null;
  let travelMarker = null;
  let currentPositionMarker = null;
  let currentPositionPoint = null;
  let currentPositionRadius = null;

  const hideCurrentPosition = () => {
    currentPositionMarker?.remove();
    currentPositionMarker = null;
  };
  const restoreCurrentPosition = () => {
    hideCurrentPosition();
    if (!currentPositionPoint) return;
    currentPositionMarker = new paper.Path.Circle({
      center: currentPositionPoint,
      radius: currentPositionRadius ?? CURRENT_POSITION_DOT_DIAMETER / 2,
      fillColor: "#111111",
    });
    currentPositionMarker.data = { mapElement: "current-position-node" };
    currentPositionMarker.bringToFront();
    paper.view.update();
  };
  const setCurrentPosition = (target) => {
    const point = target?.position ?? target;
    if (!point) return;
    currentPositionPoint = point.clone?.() ?? new paper.Point(point.x, point.y);
    currentPositionRadius = target?.position
      ? stationMarkerMetrics(target).coreRadius
      : CURRENT_POSITION_DOT_DIAMETER / (2 * Math.max(MIN_ZOOM, paper.view.zoom));
    restoreCurrentPosition();
  };
  const stop = (reason = "cancelled") => {
    const wasTravelling = animationFrame !== null || Boolean(travelMarker);
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
    travelMarker?.remove();
    travelMarker = null;
    if (wasTravelling) mapDebug("travel:cancel", { reason });
  };
  const start = (route, { onArrive, followCamera = true } = {}) => {
    stopFocusAnimation();
    stopTrackRevealAnimation("travel-start");
    stop("superseded-by-new-travel");
    hideCurrentPosition();
    if (!route?.destination) {
      onArrive?.(null);
      return () => {};
    }
    mapDebug("travel:start", {
      originStationId: route.origin?.id ?? null,
      destinationStationId: route.destination.id,
      stepCount: route.steps.length,
      totalLength: route.totalLength,
    });
    const cameraStart = { x: paper.view.center.x, y: paper.view.center.y };
    const cameraTarget = travelCameraTarget(
      cameraStart,
      route.destination.position,
      paper.view.viewSize,
      paper.view.zoom,
    );
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      if (followCamera) {
        paper.view.center = new paper.Point(cameraTarget.x, cameraTarget.y);
        constrainView();
      }
      setCurrentPosition(route.destination);
      paper.view.update();
      notifyViewChange({ source: "travel", phase: "end" });
      onArrive?.(route.destination);
      return stop;
    }

    const followsRoute = route.steps.length > 0 && route.totalLength > 0;
    const startPoint = followsRoute ? pointAtRouteDistance(route, 0) : route.destination.position;
    const metrics = stationMarkerMetrics(route.origin ?? route.destination);
    const outer = new paper.Path.Circle({
      center: startPoint, radius: metrics.radius, fillColor: "#ffffff", strokeColor: "#111111", strokeWidth: metrics.strokeWidth,
    });
    const core = new paper.Path.Circle({ center: startPoint, radius: metrics.coreRadius, fillColor: "#111111" });
    travelMarker = new paper.Group([outer, core]);
    travelMarker.data = { mapElement: "travelling-node", stationRadius: metrics.radius };
    travelMarker.bringToFront();
    const duration = followsRoute ? Math.min(2200, Math.max(650, route.totalLength * 1.35)) : 360;
    const startedAt = performance.now();
    const animate = (now) => {
      const linearProgress = Math.min(1, (now - startedAt) / duration);
      const progress = linearProgress < 0.5
        ? 2 * linearProgress ** 2
        : 1 - (-2 * linearProgress + 2) ** 2 / 2;
      travelMarker.position = followsRoute
        ? pointAtRouteDistance(route, route.totalLength * progress)
        : route.destination.position;
      travelMarker.bringToFront();
      if (followCamera) {
        const camera = interpolateTravelCamera(cameraStart, cameraTarget, progress);
        paper.view.center = new paper.Point(camera.x, camera.y);
        constrainView();
        notifyViewChange({ source: "travel", phase: "frame" });
      }
      paper.view.update();
      if (linearProgress < 1) {
        animationFrame = requestAnimationFrame(animate);
        return;
      }
      animationFrame = null;
      travelMarker.remove();
      travelMarker = null;
      setCurrentPosition(route.destination);
      notifyViewChange({ source: "travel", phase: "end" });
      mapDebug("travel:end", { destinationStationId: route.destination.id });
      onArrive?.(route.destination);
    };
    animationFrame = requestAnimationFrame(animate);
    return stop;
  };

  return {
    bringMarkersToFront: () => {
      travelMarker?.bringToFront?.();
      currentPositionMarker?.bringToFront?.();
    },
    clearCurrentPosition: () => {
      hideCurrentPosition();
      currentPositionPoint = null;
      currentPositionRadius = null;
    },
    hideCurrentPosition,
    isAnimating: () => animationFrame !== null,
    restoreCurrentPosition,
    setCurrentPosition,
    start,
    stop,
  };
}
