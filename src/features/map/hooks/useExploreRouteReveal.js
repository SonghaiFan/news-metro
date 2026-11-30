import { useEffect, useMemo, useRef } from "react";
import {
  prepareMetroTrackReveal,
  startMetroTrackRevealAnimation,
  stopMetroTrackRevealAnimation,
} from "@/lib/map/metroflowView";

/**
 * Plays a route's arrival once for each committed map model. The Paper canvas
 * remains mounted between Connect and Explore, so this deliberately reacts to
 * the Explore-only reveal ids instead of the canvas initialization lifecycle.
 */
export function useExploreRouteReveal({ appRef, mapModel, revealTrackIds }) {
  const revealedMapsRef = useRef(new WeakSet());
  const revealKey = revealTrackIds.join("|");
  const revealIds = useMemo(() => revealTrackIds, [revealKey]);

  useEffect(() => {
    if (!mapModel || !revealIds.length || revealedMapsRef.current.has(mapModel)) return undefined;
    const map = appRef.current?.map;
    if (!map || !prepareMetroTrackReveal(map, revealIds)) {
      revealedMapsRef.current.add(mapModel);
      return undefined;
    }

    // Let the Explore annotation layout settle before the path strokes arrive.
    revealedMapsRef.current.add(mapModel);
    let startFrame = requestAnimationFrame(() => {
      startFrame = requestAnimationFrame(() => {
        startFrame = null;
        startMetroTrackRevealAnimation(map, revealIds);
      });
    });
    return () => {
      if (startFrame !== null) cancelAnimationFrame(startFrame);
      stopMetroTrackRevealAnimation("explore-exit");
    };
  }, [appRef, mapModel, revealIds]);
}
