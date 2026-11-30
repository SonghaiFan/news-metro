function intersects(first, second, gap = 0) {
  return first.left < second.right + gap
    && first.right > second.left - gap
    && first.top < second.bottom + gap
    && first.bottom > second.top - gap;
}

function inside(bounds, viewport, margin = 4) {
  if (!viewport) return true;
  return bounds.left >= viewport.left + margin
    && bounds.right <= viewport.right - margin
    && bounds.top >= viewport.top + margin
    && bounds.bottom <= viewport.bottom - margin;
}

export function visibleDisplayLabelIds(
  candidates,
  stationObstacles,
  viewport,
) {
  const accepted = [];
  const visible = new Set();
  [...candidates]
    .sort((first, second) =>
      second.priority - first.priority
      || first.bounds.right - first.bounds.left
        - (second.bounds.right - second.bounds.left)
      || String(first.id).localeCompare(String(second.id)))
    .forEach((candidate) => {
      // Viewport membership is a hard gate. A selected/forced label may win
      // collisions, but it must never represent a station outside the frame.
      if (candidate.stationVisible === false) return;
      const outside = !inside(candidate.bounds, viewport);
      const hitsStation = stationObstacles.some((obstacle) =>
        obstacle.id !== candidate.stationId
        && intersects(candidate.bounds, obstacle.bounds, 3));
      const hitsLabel = accepted.some((bounds) =>
        intersects(candidate.bounds, bounds, 5));
      if (!candidate.forced && (outside || hitsStation || hitsLabel)) return;
      visible.add(candidate.id);
      accepted.push(candidate.bounds);
    });
  return visible;
}
