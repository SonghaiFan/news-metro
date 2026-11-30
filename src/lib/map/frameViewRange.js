import { ARTICLE_MAP_BOUNDS } from "@/domain/frameCoordinates.js";
import { unprojectMapBounds } from "./mapProjection.js";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function roundedHour(value) {
  return Math.round(value / HOUR_MS) * HOUR_MS;
}

function roundedSemantic(value) {
  return Number(value.toFixed(2));
}

export function frameViewRange(bounds, articles, { verticalTime = false } = {}) {
  let start = Infinity;
  let end = -Infinity;
  articles.forEach(({ timestamp }) => {
    const time = Date.parse(timestamp);
    if (!Number.isFinite(time)) return;
    start = Math.min(start, time);
    end = Math.max(end, time);
  });
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;

  const logicalBounds = unprojectMapBounds(bounds, verticalTime);
  const left = clamp(
    Math.min(logicalBounds?.left ?? ARTICLE_MAP_BOUNDS.left, logicalBounds?.right ?? ARTICLE_MAP_BOUNDS.right),
    ARTICLE_MAP_BOUNDS.left,
    ARTICLE_MAP_BOUNDS.right,
  );
  const right = clamp(
    Math.max(logicalBounds?.left ?? ARTICLE_MAP_BOUNDS.left, logicalBounds?.right ?? ARTICLE_MAP_BOUNDS.right),
    ARTICLE_MAP_BOUNDS.left,
    ARTICLE_MAP_BOUNDS.right,
  );
  const top = clamp(
    Math.min(logicalBounds?.top ?? ARTICLE_MAP_BOUNDS.top, logicalBounds?.bottom ?? ARTICLE_MAP_BOUNDS.bottom),
    ARTICLE_MAP_BOUNDS.top,
    ARTICLE_MAP_BOUNDS.bottom,
  );
  const bottom = clamp(
    Math.max(logicalBounds?.top ?? ARTICLE_MAP_BOUNDS.top, logicalBounds?.bottom ?? ARTICLE_MAP_BOUNDS.bottom),
    ARTICLE_MAP_BOUNDS.top,
    ARTICLE_MAP_BOUNDS.bottom,
  );
  const width = ARTICLE_MAP_BOUNDS.right - ARTICLE_MAP_BOUNDS.left;
  const height = ARTICLE_MAP_BOUNDS.bottom - ARTICLE_MAP_BOUNDS.top;
  const timeSpan = Math.max(end - start, DAY_MS);
  const timeAtX = (x) => start + ((x - ARTICLE_MAP_BOUNDS.left) / width) * timeSpan;
  const semanticAtY = (y) => 1 - 2 * ((y - ARTICLE_MAP_BOUNDS.top) / height);

  return {
    viewXStartMs: roundedHour(timeAtX(left)),
    viewXEndMs: roundedHour(timeAtX(right)),
    viewYMin: roundedSemantic(semanticAtY(bottom)),
    viewYMax: roundedSemantic(semanticAtY(top)),
  };
}
