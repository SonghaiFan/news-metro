import paper from "paper";
import { visibleDisplayLabelIds } from "@/lib/map/displayLabels";
import { MINOR_RADIUS } from "@/lib/map/displayResolution";

/** Resolves station-label visibility against the current Paper viewport. */
export function createScatterLabelLayout({
  externalHoverArticleRef,
  getGeometryZoom,
  getStationVisuals,
  hoverStationRef,
  isStationSelected,
  readOnlyPreview,
}) {
  const externallyHoveredStationId = () => externalHoverArticleRef.current
    ? [...getStationVisuals().entries()].find(([, station]) =>
      station.members.some(({ article }) => article.id === externalHoverArticleRef.current)
    )?.[0] ?? null
    : null;

  const layout = () => {
    const stationVisuals = getStationVisuals();
    const hoveredStationId = hoverStationRef.current ?? externallyHoveredStationId();
    const viewport = {
      left: 0,
      top: 0,
      right: paper.view.viewSize.width,
      bottom: paper.view.viewSize.height,
    };
    const viewBounds = (bounds) => {
      const topLeft = paper.view.projectToView(bounds.topLeft);
      const bottomRight = paper.view.projectToView(bounds.bottomRight);
      return {
        left: Math.min(topLeft.x, bottomRight.x),
        top: Math.min(topLeft.y, bottomRight.y),
        right: Math.max(topLeft.x, bottomRight.x),
        bottom: Math.max(topLeft.y, bottomRight.y),
      };
    };
    const stationObstacles = [...stationVisuals.entries()].map(([id, visual]) => {
      const center = paper.view.projectToView(visual.circle.position);
      const radius = MINOR_RADIUS * paper.view.zoom / getGeometryZoom() + 3;
      return {
        id,
        bounds: {
          left: center.x - radius,
          top: center.y - radius,
          right: center.x + radius,
          bottom: center.y + radius,
        },
      };
    });
    const candidates = [...stationVisuals.entries()]
      .filter(([, visual]) => visual.label)
      .map(([id, visual]) => {
        const center = paper.view.projectToView(visual.circle.position);
        const stationVisible = center.x >= -MINOR_RADIUS
          && center.x <= viewport.right + MINOR_RADIUS
          && center.y >= -MINOR_RADIUS
          && center.y <= viewport.bottom + MINOR_RADIUS;
        const selected = visual.selectedByArticle || isStationSelected(id);
        return {
          id,
          stationId: id,
          bounds: viewBounds(visual.label.bounds),
          priority: selected ? 3 : hoveredStationId === id ? 2 : 0,
          forced: selected,
          stationVisible: !readOnlyPreview || stationVisible,
        };
      });
    const visibleIds = visibleDisplayLabelIds(candidates, stationObstacles, viewport);
    stationVisuals.forEach((visual, id) => {
      if (visual.label) visual.label.visible = visibleIds.has(id);
    });
  };

  return { externallyHoveredStationId, layout };
}
