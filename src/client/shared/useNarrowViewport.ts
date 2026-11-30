"use client";

import { useEffect, useState } from "react";

/** The viewport below which the map and the Read list share the screen one at
 *  a time, rather than sitting side by side. Matches the `max-[720px]` rules. */
export function useNarrowViewport(): boolean {
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 720px)");
    const update = (): void => setIsNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isNarrow;
}
