"use client";

import { useEffect, useState } from "react";

/** Match the map's mobile breakpoint without creating a second camera. */
export function useVerticalTimeProjection(): boolean {
  const [isVertical, setIsVertical] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 720px)");
    const update = (): void => setIsVertical(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isVertical;
}
