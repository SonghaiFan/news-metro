import { useLayoutEffect, useRef } from "react";

/** Keeps the Paper canvas backing size stable while Read temporarily covers it. */
export function usePersistentMapRegion({ isMounted, isVisible }) {
  const regionRef = useRef(null);
  const regionSizeRef = useRef(null);
  useLayoutEffect(() => {
    const region = regionRef.current;
    if (!region) return undefined;
    if (!isVisible) {
      const size = regionSizeRef.current;
      if (size) {
        region.style.width = `${size.width}px`;
        region.style.height = `${size.height}px`;
      }
      return undefined;
    }
    region.style.removeProperty("width");
    region.style.removeProperty("height");
    const recordSize = () => {
      const { width, height } = region.getBoundingClientRect();
      if (width > 0 && height > 0) regionSizeRef.current = { width, height };
    };
    recordSize();
    const observer = new ResizeObserver(recordSize);
    observer.observe(region);
    return () => observer.disconnect();
  }, [isMounted, isVisible]);
  return regionRef;
}
