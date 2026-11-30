import { useEffect, useRef } from "react";
import { fitMetroMapInView, stopMetroFocusAnimation } from "@/lib/map/metroflowView";

/** Fit after the renderer has drawn its annotation cards, not the earlier route-only frame.
 * Returning from Present restores the previous Explore camera instead of resetting it.
 */
export function useExploreEntryFit(surface) {
  const previousSurface = useRef(null);
  useEffect(() => {
    const previous = previousSurface.current;
    previousSurface.current = surface;
    if (surface !== "explore" || previous === "present") return;
    let fitFrame = null;
    const layoutFrame = requestAnimationFrame(() => {
      fitFrame = requestAnimationFrame(() => {
        fitMetroMapInView({ duration: 560 });
      });
    });
    return () => {
      cancelAnimationFrame(layoutFrame);
      if (fitFrame !== null) cancelAnimationFrame(fitFrame);
      stopMetroFocusAnimation();
    };
  }, [surface]);
}
