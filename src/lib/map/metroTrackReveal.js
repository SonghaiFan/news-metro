import paper from "paper";
import { mapDebug } from "@/lib/shared/mapDebug";

const MIN_ZOOM = 0.1;
let animationFrame = null;
let activeReveal = null;

function normalizedTrackIds(value) {
  return [...new Set((Array.isArray(value) ? value : [value]).filter(Boolean))];
}

function isSameTrackSet(reveal, trackIds) {
  return reveal?.trackIds?.length === trackIds.length
    && reveal.trackIds.every((id, index) => id === trackIds[index]);
}

function restorePaths(reason) {
  if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }
  const reveal = activeReveal;
  activeReveal = null;
  if (!reveal) return;
  reveal.paths.forEach(({ path, dashArray, dashOffset, visible }) => {
    if (!path) return;
    path.dashArray = dashArray;
    path.dashOffset = dashOffset;
    path.visible = visible;
  });
  reveal.labels.forEach(({ item, visible }) => {
    if (item) item.visible = visible;
  });
  paper.view.update();
  if (reveal.started) {
    mapDebug("track-reveal:end", { trackIds: reveal.trackIds, reason });
  }
  if (reason === "completed") reveal.onComplete?.();
}

export function stopMetroTrackRevealAnimation(reason = "cancelled") {
  restorePaths(reason);
}

export function prepareMetroTrackReveal(map, trackIdsValue) {
  stopMetroTrackRevealAnimation("superseded-by-new-track");
  const requestedTrackIds = normalizedTrackIds(trackIdsValue);
  const requested = new Set(requestedTrackIds);
  const tracks = (map?.tracks ?? []).filter(({ id }) => requested.has(id));
  if (!tracks.length || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }

  const trackStates = tracks.map((track) => {
    let offset = 0;
    const paths = (track.segments ?? [])
      .map((segment) => segment.path)
      .filter((path) => path && Number.isFinite(path.length) && path.length > 0.01)
      .map((path) => {
        const state = {
          path,
          start: offset,
          length: path.length,
          dashArray: [...(path.dashArray ?? [])],
          dashOffset: path.dashOffset ?? 0,
          visible: path.visible,
        };
        offset += path.length;
        path.visible = false;
        return state;
      });
    return { id: track.id, paths, totalLength: offset };
  }).filter(({ paths }) => paths.length);
  if (!trackStates.length) return false;

  const labels = tracks.flatMap((track) => (track.segments ?? [])
    .map((segment) => segment.labelElement)
    .filter(Boolean))
    .map((item) => {
      const state = { item, visible: item.visible };
      item.visible = false;
      return state;
    });
  activeReveal = {
    trackIds: trackStates.map(({ id }) => id),
    tracks: trackStates,
    paths: trackStates.flatMap(({ paths }) => paths),
    labels,
    started: false,
    onComplete: null,
  };
  paper.view.update();
  return true;
}

export function startMetroTrackRevealAnimation(map, trackIdsValue, {
  onComplete = null,
} = {}) {
  const requestedTrackIds = normalizedTrackIds(trackIdsValue);
  if (!isSameTrackSet(activeReveal, requestedTrackIds)
    && !prepareMetroTrackReveal(map, requestedTrackIds)) {
    onComplete?.();
    return () => {};
  }
  const reveal = activeReveal;
  if (!reveal || reveal.started) return () => {};

  reveal.started = true;
  reveal.onComplete = onComplete;
  const longestTrack = Math.max(...reveal.tracks.map(({ totalLength }) => totalLength));
  const screenLength = longestTrack * Math.max(MIN_ZOOM, paper.view.zoom);
  const duration = Math.min(1800, Math.max(800, screenLength * 2.2));
  const startedAt = performance.now();
  mapDebug("track-reveal:start", {
    trackIds: reveal.trackIds,
    segmentCount: reveal.paths.length,
    longestTrack,
    duration,
  });
  const animate = (now) => {
    if (!isSameTrackSet(activeReveal, reveal.trackIds)) return;
    const progress = Math.min(1, (now - startedAt) / duration);
    reveal.tracks.forEach(({ paths, totalLength }) => {
      const revealedLength = totalLength * progress;
      paths.forEach((state) => {
        const visibleLength = Math.max(0, Math.min(state.length, revealedLength - state.start));
        state.path.visible = visibleLength > 0.01;
        state.path.dashArray = [Math.max(0.01, visibleLength), state.length + 1];
        state.path.dashOffset = 0;
      });
    });
    paper.view.update();
    if (progress < 1) {
      animationFrame = requestAnimationFrame(animate);
      return;
    }
    restorePaths("completed");
  };
  animationFrame = requestAnimationFrame(animate);
  return () => stopMetroTrackRevealAnimation("disposed");
}
