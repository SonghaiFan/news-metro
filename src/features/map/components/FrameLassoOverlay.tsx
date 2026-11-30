"use client";

import type { ReactElement } from "react";
import { useScopeSelection, type ScopeSelectionOptions } from "@/features/map/hooks/useScopeSelection";

/** Drag a freehand loop, or click polygon vertices and press Enter. */
export function FrameLassoOverlay(props: ScopeSelectionOptions): ReactElement {
  const selection = useScopeSelection(props);
  return <div ref={selection.rootRef} className="frame-lasso-overlay" tabIndex={0} role="application"
    aria-label={selection.isRectangle ? "Rectangle scope selection: drag around stations. Escape cancels." : "Lasso scope selection: drag around stations, or click vertices and press Enter. Escape cancels."}
    onKeyDown={selection.keyDown} onPointerDown={selection.pointerDown}
    onPointerMove={selection.pointerMove} onPointerUp={selection.pointerUp} onPointerCancel={props.onCancel}>
    <svg aria-hidden="true"><polygon ref={selection.trailRef} /></svg>
    <div className="frame-lasso-help">
      <span>{selection.isRectangle ? "Drag a box to select a scope." : "Draw a loop or click a polygon to select a scope."}</span>
      <button type="button" disabled={!selection.canComplete} onClick={selection.finish}>Use selection</button>
      <button type="button" onClick={props.onCancel}>Cancel</button>
    </div>
  </div>;
}
