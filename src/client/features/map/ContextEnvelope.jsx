import { useEffect, useRef, useState } from 'react';
import paper from 'paper';
import { subscribeMetroViewChange } from '@/lib/map/metroflowView';
import {
  mapPaperAnnotationScreenRects,
  mapPaperProjectRect,
  projectRectangleToScreen,
} from '@/features/map/utils/mapPaperGeometry';
import { ExploreMapCaption } from '@/features/map/components/ExploreMapCaption';
import { layoutExploreCaption } from '@/features/map/utils/layoutExploreCaption';

/** The derived outer frame. It follows Paper's camera and never captures selection gestures. */
export function ContextEnvelope({ bounds, variant = "frame", axisLabels = [], presentation = null, verticalTime = false }) {
  const root = useRef(null);
  const captionReferenceRef = useRef(null);
  const paperProjectRectRef = useRef(null);
  const [captionLayout, setCaptionLayout] = useState(null);
  useEffect(() => {
    captionReferenceRef.current = null;
    paperProjectRectRef.current = null;
    const update = (change = null) => {
      if (!root.current || !bounds || !paper.view?.viewSize) return;
      const needsPaperLayout = variant === "paper" && (
        !paperProjectRectRef.current || change?.source === "layout"
      );
      if (needsPaperLayout) paperProjectRectRef.current = mapPaperProjectRect(bounds);
      const a = paper.view.projectToView(new paper.Point(bounds.left, bounds.top));
      const b = paper.view.projectToView(new paper.Point(bounds.right, bounds.bottom));
      const rectangle = variant === "paper"
        ? projectRectangleToScreen(paperProjectRectRef.current)
        : {
          left: Math.min(a.x, b.x), top: Math.min(a.y, b.y),
          right: Math.max(a.x, b.x), bottom: Math.max(a.y, b.y),
        };
      if (!rectangle) return;
      Object.assign(root.current.style, {
        left: `${rectangle.left}px`, top: `${rectangle.top}px`,
        width: `${rectangle.right - rectangle.left}px`,
        height: `${rectangle.bottom - rectangle.top}px`,
      });
      const needsCaptionLayout = variant === "paper" && needsPaperLayout;
      if (needsCaptionLayout) {
        captionReferenceRef.current = { side: rectangle.right - rectangle.left };
        setCaptionLayout(layoutExploreCaption({
          card: rectangle,
          obstacles: mapPaperAnnotationScreenRects(),
          summary: presentation?.summary,
          title: presentation?.title,
        }));
      }
      const referenceSide = captionReferenceRef.current?.side ?? rectangle.right - rectangle.left;
      root.current.style.setProperty(
        "--explore-caption-scale",
        String((rectangle.right - rectangle.left) / Math.max(1, referenceSide)),
      );
      const overlay = root.current.parentElement;
      overlay?.style.setProperty("--map-paper-top", `${rectangle.top}px`);
      overlay?.style.setProperty("--map-paper-right", `${paper.view.viewSize.width - rectangle.right}px`);
      overlay?.style.setProperty("--map-paper-bottom", `${paper.view.viewSize.height - rectangle.bottom}px`);
      overlay?.style.setProperty("--map-paper-left", `${rectangle.left}px`);
    };
    update({ source: "layout" });
    const unsubscribe = subscribeMetroViewChange(update);
    return () => {
      unsubscribe();
      const overlay = root.current?.parentElement;
      ["top", "right", "bottom", "left"].forEach((edge) => (
        overlay?.style.removeProperty(`--map-paper-${edge}`)
      ));
      root.current?.style.removeProperty("--explore-caption-scale");
    };
  }, [bounds, presentation?.summary, presentation?.title, variant, verticalTime]);
  const isPaper = variant === "paper";
  return bounds ? <div
    ref={root}
    className={`context-envelope context-envelope-${variant}`}
    data-testid="context-envelope"
    aria-hidden={isPaper ? "true" : undefined}
    aria-label={isPaper ? undefined : variant === "locked"
      ? "Context locked: frame enclosing all scopes"
      : "Context frame: envelope of all scopes"}
  >
    {isPaper ? null : <span>{variant === "locked" ? "Context locked" : "Context frame · all scopes"}</span>}
    {isPaper ? <ExploreMapCaption
      layout={captionLayout}
      summary={presentation?.summary}
      title={presentation?.title}
    /> : null}
    {isPaper && axisLabels.length ? <div className={`map-paper-axis${verticalTime ? " is-vertical" : ""}`}>
      <strong>{axisLabels[0].label}<i>{verticalTime ? "→" : "↑"}</i></strong>
      <strong>{axisLabels.at(-1).label}<i>{verticalTime ? "←" : "↓"}</i></strong>
    </div> : null}
  </div> : null;
}
