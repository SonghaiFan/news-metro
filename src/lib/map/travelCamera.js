const HORIZONTAL_DEAD_ZONE = 0.26;
const VERTICAL_DEAD_ZONE = 0.34;

function axisTarget(center, point, allowance) {
  const delta = point - center;
  if (delta > allowance) return point - allowance;
  if (delta < -allowance) return point + allowance;
  return center;
}

export function travelCameraTarget(center, destination, viewSize, zoom = 1) {
  const safeZoom = Math.max(0.1, zoom);
  const horizontalAllowance = viewSize.width * HORIZONTAL_DEAD_ZONE / safeZoom;
  const verticalAllowance = viewSize.height * VERTICAL_DEAD_ZONE / safeZoom;
  return {
    x: axisTarget(center.x, destination.x, horizontalAllowance),
    y: axisTarget(center.y, destination.y, verticalAllowance),
  };
}

export function interpolateTravelCamera(start, target, progress) {
  const amount = Math.max(0, Math.min(1, progress));
  return {
    x: start.x + (target.x - start.x) * amount,
    y: start.y + (target.y - start.y) * amount,
  };
}
