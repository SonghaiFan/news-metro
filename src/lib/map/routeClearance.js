export function countRouteClearanceViolations(
  path,
  obstacle,
  clearance,
  ignorePoint = () => false,
) {
  if (!path?.length || !obstacle || clearance <= 0) return 0;
  const sampleCount = Math.min(
    24,
    Math.max(5, Math.ceil(path.length / Math.max(24, clearance * 2))),
  );
  let violations = 0;
  for (let index = 1; index < sampleCount; index += 1) {
    const point = path.getPointAt(path.length * index / sampleCount);
    if (!point || ignorePoint(point)) continue;
    const nearest = obstacle.getNearestPoint(point);
    if (nearest && nearest.getDistance(point) < clearance) violations += 1;
  }
  return violations;
}
