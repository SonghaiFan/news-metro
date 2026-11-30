"use client";

import { cloneElement, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const EDGE_GUTTER = 12;
const GAP = 8;

// Browser title bubbles do not know about the floating map toolbar. This
// tooltip measures its trigger and uses the free side of the viewport, so a
// control at the top of the canvas opens down into the map instead of out of
// sight.
export function Tooltip({ children, label }) {
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return undefined;
    const place = () => {
      const rect = triggerRef.current.getBoundingClientRect();
      const tooltipRect = tooltipRef.current?.getBoundingClientRect();
      const tooltipWidth = tooltipRect?.width ?? 0;
      const tooltipHeight = tooltipRect?.height ?? 0;
      const aboveSpace = rect.top - EDGE_GUTTER;
      const belowSpace = window.innerHeight - rect.bottom - EDGE_GUTTER;
      const above = aboveSpace >= tooltipHeight + GAP || aboveSpace > belowSpace;
      setPosition({
        left: Math.max(EDGE_GUTTER + tooltipWidth / 2, Math.min(
          window.innerWidth - EDGE_GUTTER - tooltipWidth / 2,
          rect.left + rect.width / 2,
        )),
        top: above ? rect.top - GAP : rect.bottom + GAP,
        placement: above ? "top" : "bottom",
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  const trigger = cloneElement(children, {
    "aria-describedby": children.props["aria-describedby"]
      ? `${children.props["aria-describedby"]} ${tooltipId}` : tooltipId,
  });

  return <span ref={triggerRef} className="map-tooltip-trigger"
    onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(false)}
    onFocusCapture={() => setOpen(true)} onBlurCapture={() => setOpen(false)}>
    {trigger}
    {open ? createPortal(<span ref={tooltipRef} id={tooltipId} role="tooltip"
      data-placement={position?.placement} className="map-tooltip"
      style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: "hidden" }}>
      {label}
    </span>, document.body) : null}
  </span>;
}
