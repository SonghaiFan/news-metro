import { Tooltip } from "@/client/shared/Tooltip";
import { Toolbar, ToolbarActions, ToolbarButton, ToolbarContext, ToolbarRule } from "@/components/ui";

export function ScatterCanvasToolbar({ actions, state }) {
  const {
    draftCount,
    existingTrackCount,
    frameAggregationRate,
    frameResolutionLabel,
    modifierLabel,
    readOnlyPreview,
    resolutionEditingDisabled,
    resolutionZoomActive,
    scopeSelectionEnabled,
    selectedScopeCount,
    selectionShape,
    lassoActive,
    visibleCount,
  } = state;

  return <Toolbar label="Map controls">
    <ToolbarContext aria-live={readOnlyPreview ? "polite" : undefined}>
      {readOnlyPreview ? <>
        <strong>{frameResolutionLabel}</strong>
        <span title={`${frameAggregationRate}% of related articles grouped`}>{frameAggregationRate}% grouped</span>
      </> : <>
        <strong>{existingTrackCount ? "Add route" : "Draw a route"}</strong>
        <span>{visibleCount} stations in view</span>
      </>}
    </ToolbarContext>
    <ToolbarActions>
      {readOnlyPreview ? <Tooltip label="Hold Option (Mac) or Alt (Windows) while zooming to adjust resolution temporarily"><label className="relative flex min-h-8 cursor-pointer items-center gap-2 border-l border-line pl-3 text-xs text-ink has-disabled:cursor-default has-disabled:opacity-40">
        <span>Resolution zoom</span>
        <span className="relative flex h-5 w-8 shrink-0 p-0">
          <input type="checkbox" role="switch" aria-label="Zoom to adjust resolution"
            className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0"
            checked={resolutionZoomActive} disabled={resolutionEditingDisabled}
            onChange={(event) => actions.changeResolutionZoom(event.target.checked)} />
          <span className="pointer-events-none h-5 w-8 shrink-0 rounded-full bg-[#d0d0d5] p-0.5 after:block after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform after:content-[''] peer-checked:bg-ink peer-checked:after:translate-x-3 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-accent-deep motion-reduce:after:transition-none" aria-hidden="true" />
        </span>
        <kbd className="text-[11px] text-muted" aria-hidden="true">{modifierLabel}</kbd>
      </label></Tooltip> : null}
      {readOnlyPreview && scopeSelectionEnabled ? <>
        <ToolbarButton aria-pressed={lassoActive && selectionShape === "rectangle"} onClick={() => actions.chooseSelectionShape("rectangle")}>Rectangle</ToolbarButton>
        <ToolbarButton aria-pressed={lassoActive && selectionShape === "lasso"} onClick={() => actions.chooseSelectionShape("lasso")}>Lasso</ToolbarButton>
        {selectedScopeCount !== null ? <span role="status">{selectedScopeCount} selected</span> : null}
      </> : null}
      <Tooltip label={resolutionZoomActive ? "Zoom in and reveal more detail" : "Zoom in without changing station grouping"}><ToolbarButton aria-label={resolutionZoomActive ? "Zoom in and reveal more detail" : "Zoom in"}
        onClick={(event) => actions.zoom(1.25, event)}>+</ToolbarButton></Tooltip>
      <Tooltip label={resolutionZoomActive ? "Zoom out and group nearby coverage" : "Zoom out without changing station grouping"}><ToolbarButton aria-label={resolutionZoomActive ? "Zoom out and group nearby coverage" : "Zoom out"}
        onClick={(event) => actions.zoom(1 / 1.25, event)}>−</ToolbarButton></Tooltip>
      {!readOnlyPreview ? <Tooltip label="Fit every station in view"><ToolbarButton onClick={actions.fit}>Fit</ToolbarButton></Tooltip> : null}
      {!readOnlyPreview ? <>
        <ToolbarRule />
        {draftCount ? <Tooltip label="Remove the last stop (Backspace)"><ToolbarButton onClick={actions.undoDraftStation}>Undo stop</ToolbarButton></Tooltip> : null}
        <Tooltip label={draftCount < 2 ? "Click at least two stations in travel order first" : "Create the route from the selected stops (Enter)"}><ToolbarButton disabled={draftCount < 2}
          onClick={actions.createTrack}>Create route{draftCount ? ` (${draftCount})` : ""}</ToolbarButton></Tooltip>
        {existingTrackCount ? <Tooltip label="Discard this route (Esc)"><ToolbarButton onClick={actions.cancelRoute}>Cancel</ToolbarButton></Tooltip> : null}
      </> : null}
    </ToolbarActions>
  </Toolbar>;
}
