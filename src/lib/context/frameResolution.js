export const MIN_RESOLUTION = 0.1;
export const MAX_RESOLUTION = 12;

export function clampResolution(value) {
  return Math.max(MIN_RESOLUTION, Math.min(MAX_RESOLUTION, value));
}

// Equal slider distances represent equal ratios, matching wheel zoom.
export function resolutionFromSlider(value) {
  return MIN_RESOLUTION * (MAX_RESOLUTION / MIN_RESOLUTION) ** (value / 100);
}

export function resolutionToSlider(value) {
  return 100 * Math.log(clampResolution(value) / MIN_RESOLUTION)
    / Math.log(MAX_RESOLUTION / MIN_RESOLUTION);
}

export function coupledZoomFactor(cameraZoom, resolutionZoom, factor) {
  if (!Number.isFinite(factor) || factor <= 0) return 1;
  // Both dimensions stop together, preserving their ratio at either limit.
  return Math.max(MIN_RESOLUTION / cameraZoom, MIN_RESOLUTION / resolutionZoom,
    Math.min(MAX_RESOLUTION / cameraZoom, MAX_RESOLUTION / resolutionZoom, factor));
}

export function frameResolutionSummary(articleCount, stationCount) {
  const articles = Math.max(0, Number(articleCount) || 0);
  const stations = Math.max(0, Math.min(articles, Number(stationCount) || 0));
  const stationRatio = articles ? stations / articles : 0;
  const aggregationRate = articles
    ? Math.round((1 - stationRatio) * 100)
    : 0;
  const category = stationRatio <= 0.45
    ? "Big picture"
    : stationRatio <= 0.72
      ? "Overview"
      : stationRatio <= 0.9
        ? "Balanced"
        : "Detail";
  return { category, aggregationRate, stationRatio };
}
