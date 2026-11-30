import { InspectorWorkspace } from "@/client/shared/InspectorPanel";
import { MapWorkProgress } from "@/client/features/map/MapWorkProgress";
import { cx } from "@/components/ui";

// Stable map-stage layout primitives. App supplies product state; these
// wrappers own the shared spacing, responsive behavior, and surface chrome.
export function MapWorkspace({
  workspaceRef,
  stage,
  mapVisible,
  mobilePane,
  retained,
  feedCollapsed,
  panelsHidden,
  children,
}) {
  return <InspectorWorkspace
    workspaceRef={workspaceRef}
    stage={stage}
    className={cx(
      "story-workspace relative isolate h-full min-h-0 w-full overflow-hidden bg-paper",
      "[container-name:story-workspace] [container-type:inline-size]",
      "[--drawer-paper:var(--paper)] [--drawer-edge:color-mix(in_srgb,var(--ink)_56%,transparent)] [--drawer-rule:color-mix(in_srgb,var(--ink)_16%,transparent)]",
      "[--drawer-shadow:12px_0_30px_rgba(23,25,22,.07)]",
      mapVisible ? `map-open mobile-pane-${mobilePane}` : "read-open",
      retained && "map-retained",
      feedCollapsed && mapVisible && "feed-collapsed",
      panelsHidden && "explore-panels-hidden",
    )}
  >
    {children}
  </InspectorWorkspace>;
}

export function CanvasToolbarHost({ mounted, visible, hostRef }) {
  if (!mounted) return null;
  return <div
    ref={hostRef}
    className={cx(
      // This host positions the toolbar; it no longer paints it. The floating
      // chrome it used to reach in and set is the `floating` toolbar placement,
      // published by ArticleNodeCanvasLayout and applied in ui/Toolbar.tsx.
      "canvas-toolbar-host pointer-events-none absolute inset-x-0 top-[.65rem] z-[11] flex h-auto justify-center px-3",
      "[container-name:canvas-toolbar] [container-type:inline-size]",
      "max-[720px]:inset-x-2 max-[720px]:top-2 max-[720px]:z-[13] max-[720px]:justify-start",
      !visible && "hidden",
    )}
  />;
}

export function MapCanvasSurface({ mounted, visible, mobilePane, working, regionRef, children }) {
  if (!mounted) return null;
  return <div
    ref={regionRef}
    className={cx(
      "story-map-region absolute inset-0 z-[1] min-w-0 overflow-hidden bg-paper p-0",
      // Read is the foreground sheet of the same workspace. Keep a retained
      // map painted in place behind it so narrowing Read reveals the finished
      // canvas instead of an empty frame while the map fades and jumps in.
      // The map enters beneath the Read sheet. A short composited lateral
      // move makes its arrival feel like a pan as Read narrows, rather than a
      // freshly mounted canvas lighting up at the end of the wait.
      "visible transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none",
      visible ? "pointer-events-auto translate-x-0 opacity-100" : "pointer-events-none -translate-x-5 opacity-0",
      visible && mobilePane === "stories"
        && "max-[720px]:pointer-events-none max-[720px]:translate-x-full max-[720px]:opacity-0",
    )}
    style={{ "--map-chrome-left": "0px", "--map-chrome-right": "0px", "--map-chrome-bottom": "0px" }}
    aria-hidden={!visible}
    inert={!visible}
  >
    <MapWorkProgress work={working} />
    <div className={cx(
      "metro-workspace frank-explore-workspace relative grid h-full min-h-0 min-w-0 grid-cols-[minmax(0,1fr)]",
      working && "pointer-events-none opacity-[.42] transition-opacity duration-200",
    )}>
      <section className="metro-map-panel relative block h-full min-h-0 min-w-0 overflow-hidden border-0">
        {children}
      </section>
    </div>
  </div>;
}
