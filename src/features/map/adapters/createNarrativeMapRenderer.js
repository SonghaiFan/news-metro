import paper from "paper";
import { createMapRelationsSnapshot } from "@/lib/map/mapRelations";
import {
  invalidateMetroTravelGraph,
  notifyMetroViewChange,
  stopMetroTrackRevealAnimation,
  stopMetroTravelAnimation,
} from "@/lib/map/metroflowView";
import { createRevision } from "@/metroflow/utils/revision";

export function createNarrativeMapRenderer({
  appRef,
  applyMapHighlight,
  drawSettingsRef,
  editableRef,
  onMapRelationsChangeRef,
  setRevision,
}) {
  const redraw = (fast = false) => {
    const app = appRef.current;
    if (!app) return;
    stopMetroTrackRevealAnimation("map-redraw");
    stopMetroTravelAnimation("map-redraw");
    app.map.draw({
      ...drawSettingsRef.current,
      editable: editableRef.current,
      isEditable: () => editableRef.current,
      fast,
      onLabelDragEnd: () => commit(),
    });
    applyMapHighlight(app.map);
    paper.view.update();
    notifyMetroViewChange({ source: "layout" });
    if (!fast) setRevision((value) => value + 1);
  };
  const redrawPathSegment = (segment) => {
    const app = appRef.current;
    if (!app || !segment || !editableRef.current) return;
    const { track } = app.map.findSegment(segment.id);
    const previous = track?.segmentToStation(segment.stationA);
    segment.draw(previous, { ...drawSettingsRef.current, editable: editableRef.current, fast: true });
    app.map.enforceVisualLayerOrder();
    paper.view.update();
  };
  const commit = () => {
    const map = appRef.current?.map;
    if (!editableRef.current || !map) return;
    invalidateMetroTravelGraph(map);
    createRevision(map);
    redraw();
    onMapRelationsChangeRef.current?.(createMapRelationsSnapshot(map));
  };
  return { commit, redraw, redrawPathSegment };
}
