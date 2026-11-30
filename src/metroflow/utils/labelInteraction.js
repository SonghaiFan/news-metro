import paper from "paper";
import { setManualTextPosition, updateStationLabelGuide } from "./text";

/** A label drag updates only its geometry; history and collision layout commit on release. */
export function bindLabelInteraction(label, station, { isEditable, paths, trackWidth, onCommit }) {
  let grabOffset = null;
  let moved = false;
  const canvas = paper.view.element;
  const cursor = (value) => { canvas.dataset.mapCursor = value === "grabbing" ? "station-drag" : "pan"; };
  const paintHover = (active) => {
    if (label.labelBackground) {
      label.labelBackground.fillColor = new paper.Color(active ? "#eef1ff" : "#fff");
      label.labelBackground.strokeColor = new paper.Color(active ? "#2446ff" : "#888");
    } else label.fillColor = new paper.Color(active ? "#2446ff" : "#111");
    paper.view.update();
  };
  label.onMouseDown = event => {
    if (!isEditable()) return;
    event.stopPropagation();
    grabOffset = label.position.subtract(event.point);
    moved = false;
    cursor("grabbing");
  };
  label.onMouseDrag = event => {
    if (!isEditable() || !grabOffset) return;
    event.stopPropagation();
    moved = true;
    cursor("grabbing");
    setManualTextPosition(label, station, event.point.add(grabOffset), paths, trackWidth);
    updateStationLabelGuide(label, station);
    paper.view.update();
  };
  label.onMouseUp = event => {
    if (!grabOffset) return;
    event.stopPropagation();
    grabOffset = null;
    cursor("grab");
    if (moved) onCommit?.(station);
  };
  label.onMouseEnter = event => {
    if (!isEditable()) return;
    event.stopPropagation();
    cursor("grab");
    paintHover(true);
  };
  label.onMouseMove = event => {
    if (!isEditable()) return;
    event.stopPropagation();
    cursor(grabOffset ? "grabbing" : "grab");
  };
  label.onMouseLeave = () => {
    if (!isEditable()) return;
    cursor(grabOffset ? "grabbing" : "grab");
    paintHover(false);
  };
}
