import paper from "paper";
import { MINOR_RADIUS } from "@/lib/map/displayResolution";
import {
  clearMetroMapHover,
  panMetroMapByViewDelta,
  pointerViewPoint,
  setCanvasCursor,
} from "@/lib/map/metroflowView";

/** Binds pointer gestures to station selection, route drafting, and camera pan. */
export function createScatterInputController({
  canvas,
  draftStationIdsRef,
  draftStationOrderRef,
  eligibleStationIds,
  getGeometryZoom,
  getResolution,
  hoverController,
  labelLayout,
  latestArticleByIdRef,
  onFrameSelectionChangeRef,
  onOpenRef,
  onSelectRef,
  removeLastDraftStationRef,
  routeDrawingRef,
  selectedStationRef,
  setDraftCount,
  setPathMessage,
  styleStation,
}) {
  let drag = null;
  const stationAt = (point) => {
    const hits = paper.project.hitTestAll(point, {
      fill: true,
      stroke: true,
      tolerance: MINOR_RADIUS / getGeometryZoom(),
    }).filter(({ item }) => item?.data?.members);
    hits.sort((first, second) =>
      point.getDistance(first.item.data.center) - point.getDistance(second.item.data.center)
    );
    return hits[0]?.item ?? null;
  };
  const currentArticles = (members) => members.map(({ article }) =>
    latestArticleByIdRef.current.get(article.id) ?? article
  );
  const toggleDraftStation = (stationId) => {
    const stationIds = draftStationIdsRef.current;
    const stationOrder = draftStationOrderRef.current;
    if (stationIds.has(stationId)) {
      stationIds.delete(stationId);
      draftStationOrderRef.current = stationOrder.filter((id) => id !== stationId);
    } else {
      stationIds.add(stationId);
      stationOrder.push(stationId);
    }
    styleStation(stationId);
    labelLayout.layout();
    setPathMessage("");
    setDraftCount(draftStationOrderRef.current.length);
    const selectedStations = getResolution().stations.filter(({ id }) => stationIds.has(id));
    onFrameSelectionChangeRef.current?.({
      articleCount: selectedStations.reduce((count, station) => count + station.members.length, 0),
      stationCount: selectedStations.length,
    });
    paper.view.update();
  };
  const removeLastDraftStation = () => {
    const stationId = draftStationOrderRef.current.at(-1);
    if (stationId) toggleDraftStation(stationId);
  };
  const onMouseDown = (event) => {
    const hit = stationAt(event.point);
    drag = { hit, point: pointerViewPoint(canvas, event), moved: false };
    setCanvasCursor(canvas, hit ? "inspect" : "panning");
  };
  const onMouseDrag = (event) => {
    if (!drag || drag.hit) return;
    const next = pointerViewPoint(canvas, event);
    const delta = next.subtract(drag.point);
    if (delta.length > 1) drag.moved = true;
    panMetroMapByViewDelta(delta);
    drag.point = next;
  };
  const onMouseMove = (event) => {
    if (drag?.moved) return;
    const stationId = stationAt(event.point)?.data?.stationId ?? null;
    hoverController.setHoveredStation(stationId, event.point);
    setCanvasCursor(canvas, stationId ? "inspect" : "pan");
  };
  const onMouseUp = (event) => {
    const press = drag;
    drag = null;
    setCanvasCursor(canvas, "pan");
    if (!press?.hit || press.moved) return;
    const { stationId, members } = press.hit.data;
    const isDraftSelection = routeDrawingRef.current
      || event.modifiers?.shift
      || event.event?.shiftKey;
    if (isDraftSelection) {
      if (eligibleStationIds && !eligibleStationIds.includes(stationId)) {
        setPathMessage("Choose a station inside the selected scope.");
        return;
      }
      toggleDraftStation(stationId);
      if (routeDrawingRef.current) {
        const articles = currentArticles(members);
        onSelectRef.current?.(articles[0] ?? null, articles.map(({ id }) => id));
      }
      return;
    }
    const previousSelection = selectedStationRef.current;
    clearMetroMapHover();
    selectedStationRef.current = stationId;
    styleStation(previousSelection);
    styleStation(stationId);
    const articles = currentArticles(members);
    onSelectRef.current?.(articles[0] ?? null, articles.map(({ id }) => id));
    hoverController.apply();
    paper.view.update();
  };
  const onDoubleClick = (event) => {
    if (routeDrawingRef.current) return;
    const bounds = canvas.getBoundingClientRect();
    const point = new paper.Point(event.clientX - bounds.left, event.clientY - bounds.top);
    const hit = stationAt(paper.view.viewToProject(point));
    if (!hit) return;
    event.preventDefault();
    const { stationId, members } = hit.data;
    const articles = currentArticles(members);
    onOpenRef.current?.(articles[0] ?? null, articles.map(({ id }) => id), { stationId });
  };
  const onMouseLeave = () => {
    hoverController.setHoveredStation(null);
    setCanvasCursor(canvas, "pan");
  };

  const attach = () => {
    removeLastDraftStationRef.current = removeLastDraftStation;
    paper.view.onMouseDown = onMouseDown;
    paper.view.onMouseDrag = onMouseDrag;
    paper.view.onMouseMove = onMouseMove;
    paper.view.onMouseUp = onMouseUp;
    canvas.addEventListener("mouseleave", onMouseLeave);
    canvas.addEventListener("dblclick", onDoubleClick);
  };
  const destroy = () => {
    removeLastDraftStationRef.current = null;
    canvas.removeEventListener("mouseleave", onMouseLeave);
    canvas.removeEventListener("dblclick", onDoubleClick);
    paper.view.onMouseDown = null;
    paper.view.onMouseDrag = null;
    paper.view.onMouseMove = null;
    paper.view.onMouseUp = null;
  };

  return { attach, destroy };
}
