import paper from "paper";
import { mapDebug } from "@/lib/shared/mapDebug";
import {
  findMetroMapHit,
  panMetroMapByViewDelta,
  pointerViewPoint,
  setCanvasCursor,
} from "@/lib/map/metroflowView";
import { snapMapPoint } from "@/lib/map/layoutGrid";
import { mapResolutionSummary, stationArticleIds } from "@/features/map/adapters/narrativeMapDetails";

function sameFocus(first, second) {
  return first?.nodeId === second?.nodeId
    && first?.articleId === second?.articleId
    && first?.segmentId === second?.segmentId
    && first?.trackId === second?.trackId;
}

function stationFocus(station) {
  return {
    stationId: station.id,
    nodeId: station.parentMajorId ?? station.nodeId ?? null,
    articleId: station.representativeArticleId ?? station.articleId ?? stationArticleIds(station)[0] ?? null,
    articleIds: stationArticleIds(station),
  };
}

export function createNarrativePointerController({
  applyMapHighlight,
  canvas,
  commit,
  editableRef,
  focusRef,
  hoverRef,
  lastPanPointRef,
  map: initialMap,
  getMap,
  onFocusChangeRef,
  onHoverChangeRef,
  onOpenFocusRef,
  pathControlDragRef,
  panningRef,
  redrawPathSegment,
  redoEdit,
  undoEdit,
  viewPressRef,
}) {
  let map = initialMap;
  let previewFrame = null;
  let hoveredPath = null;
  let hoverWidth = 0;
  const clearPathHover = () => {
    if (hoveredPath && !hoveredPath.removed) hoveredPath.strokeWidth = hoverWidth;
    hoveredPath = null;
  };
  const hitAt = (point) => {
    map = getMap?.() ?? map;
    return findMetroMapHit(map, point, 8 / paper.view.zoom);
  };
  const setHover = (focus) => {
    if (sameFocus(hoverRef.current, focus)) return;
    hoverRef.current = focus;
    applyMapHighlight(map);
    onHoverChangeRef.current?.(focus ? { ...focus, source: "map" } : null);
  };
  const updatePointerFeedback = (point) => {
    const { station, segmentHit, connection } = hitAt(point);
    const segmentResult = segmentHit ? map.findSegmentByPathId(segmentHit.item.id) : null;
    const segment = segmentResult?.segment ?? null;
    if (editableRef.current) {
      const path = segment?.path ?? null;
      if (path !== hoveredPath) {
        clearPathHover();
        if (path) { hoveredPath = path; hoverWidth = path.strokeWidth; path.strokeWidth += 4 / paper.view.zoom; }
        paper.view.update();
      }
    } else clearPathHover();
    const viewPoint = paper.view.projectToView(point);
    const bounds = canvas.getBoundingClientRect();
    const focus = station
      ? {
        nodeId: station.parentMajorId ?? station.nodeId ?? null,
        articleId: station.representativeArticleId ?? station.articleId ?? null,
        anchor: { clientX: bounds.left + viewPoint.x, clientY: bounds.top + viewPoint.y },
      }
      : connection
        ? { nodeId: connection.semanticNodeId ?? connection.stationA.nodeId ?? null }
        : segment ? { trackId: segmentResult.track.id } : null;
    setHover(station ? focus : null);
    setCanvasCursor(canvas, station ? "inspect" : segment && editableRef.current ? "station-move" : "pan");
  };
  const onMouseDown = (event) => {
    const { connection, segmentHit, station } = hitAt(event.point);
    mapDebug("selection:canvas-pointer-down", {
      zoom: paper.view.zoom,
      stationId: station?.id ?? null,
      nodeId: station?.nodeId ?? null,
      articleIds: stationArticleIds(station),
      connectionId: connection?.id ?? null,
      segmentId: segmentHit?.item?.id ?? null,
      map: mapResolutionSummary(map),
    });
    if (station) {
      const start = pointerViewPoint(canvas, event);
      viewPressRef.current = { station, focus: stationFocus(station), start, moved: false };
      panningRef.current = true;
      lastPanPointRef.current = start;
      setCanvasCursor(canvas, "panning");
      return;
    }
    const segment = segmentHit ? map.findSegmentByPathId(segmentHit.item.id).segment : null;
    if (segment && editableRef.current) {
      clearPathHover();
      pathControlDragRef.current = { segment, moved: false };
      setCanvasCursor(canvas, "station-drag");
      return;
    }
    const start = pointerViewPoint(canvas, event);
    viewPressRef.current = null;
    panningRef.current = true;
    lastPanPointRef.current = start;
    setCanvasCursor(canvas, "panning");
  };
  const onMouseDrag = (event) => {
    if (pathControlDragRef.current) {
      const drag = pathControlDragRef.current;
      const snappedPoint = snapMapPoint(event.point, map.layoutGrid);
      const next = new paper.Point(snappedPoint.x, snappedPoint.y);
      if (drag.segment.controlPoint?.equals(next)) return;
      drag.moved = true;
      drag.segment.controlPoint = next;
      setCanvasCursor(canvas, "station-drag");
      if (previewFrame === null) previewFrame = requestAnimationFrame(() => {
        previewFrame = null;
        if (pathControlDragRef.current) redrawPathSegment(pathControlDragRef.current.segment);
      });
      return;
    }
    if (!panningRef.current) return;
    const nextPoint = pointerViewPoint(canvas, event);
    const delta = nextPoint.subtract(lastPanPointRef.current);
    const press = viewPressRef.current;
    if (press && nextPoint.getDistance(press.start) > 4) press.moved = true;
    lastPanPointRef.current = nextPoint;
    panMetroMapByViewDelta(delta);
  };
  const onMouseUp = (event) => {
    if (pathControlDragRef.current) {
      if (previewFrame !== null) cancelAnimationFrame(previewFrame);
      previewFrame = null;
      const { moved } = pathControlDragRef.current;
      pathControlDragRef.current = null;
      if (moved) commit();
      updatePointerFeedback(event.point);
      return;
    }
    if (panningRef.current) {
      const press = viewPressRef.current;
      panningRef.current = false;
      viewPressRef.current = null;
      lastPanPointRef.current = null;
      if (canvas.dataset.stationNavigation !== "disabled" && press?.station && !press.moved) {
        focusRef.current = press.focus;
        onFocusChangeRef.current?.(press.focus);
      }
    }
    updatePointerFeedback(event.point);
  };
  const onDoubleClick = (event) => {
    if (canvas.dataset.stationNavigation === "disabled") return;
    const bounds = canvas.getBoundingClientRect();
    const viewPoint = new paper.Point(event.clientX - bounds.left, event.clientY - bounds.top);
    const { station } = hitAt(paper.view.viewToProject(viewPoint));
    if (!station) return;
    event.preventDefault();
    const focus = stationFocus(station);
    focusRef.current = focus;
    onOpenFocusRef.current?.(focus);
  };
  const onMouseLeave = () => {
    if (panningRef.current) return;
    clearPathHover();
    paper.view.update();
    setHover(null);
    setCanvasCursor(canvas, "pan");
  };
  const onKeyDown = (event) => {
    if (event.target.matches("input, textarea, select") || !editableRef.current) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redoEdit(); else undoEdit();
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "y") {
      event.preventDefault();
      redoEdit();
    }
  };

  setCanvasCursor(canvas, "pan");
  paper.view.onMouseDown = onMouseDown;
  paper.view.onMouseDrag = onMouseDrag;
  paper.view.onMouseMove = (event) => { if (!panningRef.current) updatePointerFeedback(event.point); };
  paper.view.onMouseUp = onMouseUp;
  canvas.addEventListener("mouseleave", onMouseLeave);
  canvas.addEventListener("dblclick", onDoubleClick);
  window.addEventListener("keydown", onKeyDown);
  return () => {
    if (previewFrame !== null) cancelAnimationFrame(previewFrame);
    clearPathHover();
    canvas.style.cursor = "";
    canvas.removeEventListener("mouseleave", onMouseLeave);
    canvas.removeEventListener("dblclick", onDoubleClick);
    window.removeEventListener("keydown", onKeyDown);
    paper.view.onMouseDown = null;
    paper.view.onMouseDrag = null;
    paper.view.onMouseMove = null;
    paper.view.onMouseUp = null;
  };
}
