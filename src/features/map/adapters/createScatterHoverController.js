import paper from "paper";
import { clearMetroMapHover, highlightPaperItems } from "@/lib/map/metroflowView";

/** Owns Paper hover decoration and the corresponding article notification. */
export function createScatterHoverController({
  canvas,
  enforceLayerOrder,
  getGeometryZoom,
  getStationVisuals,
  hoverStationRef,
  labelLayout,
  onHoverArticlesRef,
}) {
  const apply = () => {
    const stationId = hoverStationRef.current ?? labelLayout.externallyHoveredStationId();
    const visual = getStationVisuals().get(stationId);
    labelLayout.layout();
    if (!stationId || !visual) {
      clearMetroMapHover();
      enforceLayerOrder();
      if (stationId && !visual) hoverStationRef.current = null;
      return;
    }
    highlightPaperItems({
      focusItems: [visual.circle],
      haloStrokeWidth: 4 / getGeometryZoom(),
      enforceVisualLayerOrder: enforceLayerOrder,
    });
    enforceLayerOrder();
    paper.view.update();
  };

  const setHoveredStation = (stationId, point = null) => {
    if (hoverStationRef.current === stationId) return;
    hoverStationRef.current = stationId;
    const visual = getStationVisuals().get(stationId);
    const viewPoint = point ? paper.view.projectToView(point) : null;
    const canvasBounds = point ? canvas.getBoundingClientRect() : null;
    onHoverArticlesRef.current?.(
      visual?.members.map(({ article }) => article.id) ?? [],
      visual && viewPoint && canvasBounds ? {
        articleId: visual.members[0]?.article.id ?? null,
        nodeId: stationId,
        source: "map",
        anchor: {
          clientX: canvasBounds.left + viewPoint.x,
          clientY: canvasBounds.top + viewPoint.y,
        },
      } : null,
    );
    apply();
  };

  return { apply, setHoveredStation };
}
