import { useRef } from "react";
import { createMapRelationsSnapshot } from "@/lib/map/mapRelations";
import { invalidateMetroTravelGraph } from "@/lib/map/metroflowView";
import * as metroflow from "@/metroflow/index";
import { redo, undo } from "@/metroflow/utils/revision";

export function useNarrativeHistory({
  appRef,
  layoutOnly = false,
  canRedoModel,
  canUndoModel,
  editableRef,
  onMapRelationsChangeRef,
  onRedoModel,
  onUndoModel,
  redraw,
}) {
  const modelHistoryRef = useRef({ canUndoModel, canRedoModel, onUndoModel, onRedoModel, layoutOnly });
  modelHistoryRef.current = { canUndoModel, canRedoModel, onUndoModel, onRedoModel, layoutOnly };

  const restore = (action) => {
    const app = appRef.current;
    if (!app || !editableRef.current) return;
    app.map = action(app.map);
    metroflow.interaction.setCurrentMap(app.map);
    invalidateMetroTravelGraph(app.map);
    redraw();
    onMapRelationsChangeRef.current?.(createMapRelationsSnapshot(app.map));
  };
  const undoEdit = () => {
    if (!modelHistoryRef.current.layoutOnly && modelHistoryRef.current.canUndoModel) {
      modelHistoryRef.current.onUndoModel?.();
      return;
    }
    restore(undo);
  };
  const redoEdit = () => {
    if (!modelHistoryRef.current.layoutOnly && modelHistoryRef.current.canRedoModel) {
      modelHistoryRef.current.onRedoModel?.();
      return;
    }
    restore(redo);
  };

  return { redoEdit, undoEdit };
}
