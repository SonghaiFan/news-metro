import paper from "paper";
import { clearMetroFrameViewport } from "@/lib/map/metroflowView";
import * as metroflow from "@/metroflow/index";
import { DEFAULT_DRAW_SETTINGS } from "@/metroflow/editor/constants";
import { clearRevisions, createRevision } from "@/metroflow/utils/revision";

export function initializeNarrativeMapCanvas({
  canvas,
  editableRef,
  externalCanvasRef,
  initialMap,
  onLabelDragEnd,
}) {
  clearMetroFrameViewport();
  const reusingPaperSurface = Boolean(externalCanvasRef && paper.view?.element === canvas);
  const outgoingCamera = reusingPaperSurface && paper.view?.center
    ? { center: paper.view.center.clone(), zoom: paper.view.zoom }
    : null;
  if (!reusingPaperSurface) paper.setup(canvas);
  else paper.project.clear();
  paper.view.autoUpdate = false;
  const app = { map: metroflow.serialize.loadMap(initialMap) };
  metroflow.interaction.setCurrentMap(app.map);
  clearRevisions();
  createRevision(app.map);
  app.map.draw({
    ...DEFAULT_DRAW_SETTINGS,
    editable: editableRef.current,
    isEditable: () => editableRef.current,
    onLabelDragEnd,
  });
  paper.view.update();
  return { app, outgoingCamera };
}
