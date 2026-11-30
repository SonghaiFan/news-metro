import { useCallback } from "react";
import paper from "paper";
import { pointInPolygon } from "@/domain/frameScope";

/** Converts lasso screen points into the immutable Frame article scope. */
export function useScopeLasso({
  canvasRef,
  cropEditedRef,
  frameRef,
  onFrameEdit,
  renderRef,
  selectedScopeRef,
  setLassoActive,
  setPathMessage,
  setSelectedScopeCount,
}) {
  const completeScopeLasso = useCallback((points) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const polygon = points.map(({ x, y }) => paper.view.viewToProject(new paper.Point(
      (x - bounds.left) * paper.view.viewSize.width / bounds.width,
      (y - bounds.top) * paper.view.viewSize.height / bounds.height,
    )));
    const articleIds = frameRef.current.allStations
      .filter(({ center }) => pointInPolygon(center, polygon))
      .flatMap(({ members }) => members.map(({ article }) => article.id));
    if (!articleIds.length) {
      setPathMessage("No stations inside the selection. Draw around at least one station.");
      setLassoActive(false);
      return;
    }
    selectedScopeRef.current = new Set(articleIds);
    setSelectedScopeCount(articleIds.length);
    setLassoActive(false);
    cropEditedRef.current = true;
    onFrameEdit?.();
    setPathMessage("");
    renderRef.current?.redraw();
  }, [canvasRef, cropEditedRef, frameRef, onFrameEdit, renderRef, selectedScopeRef,
    setLassoActive, setPathMessage, setSelectedScopeCount]);

  return { completeScopeLasso };
}
