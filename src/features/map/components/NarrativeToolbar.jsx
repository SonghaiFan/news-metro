import { Tooltip } from "@/client/shared/Tooltip";
import { Toolbar, ToolbarActions, ToolbarButton, ToolbarContext, ToolbarGroup, ToolbarRule } from "@/components/ui";

export function NarrativeToolbar({
  canRedo,
  canUndo,
  editable,
  onFit,
  onRedo,
  onToggleEditable,
  onUndo,
  onZoom,
  modeToggleLabel,
  showModeToggle,
  toolbarAction,
  toolbarContext,
  viewToolbarAction,
}) {
  const presenting = modeToggleLabel === "Adjust layout";
  // Present mode labels its glyph controls ("Map +"), so they hug their content
  // instead of holding a square footprint.
  const iconVariant = presenting ? "iconWide" : "icon";
  return <Toolbar label="Path controls">
    {toolbarContext ? <ToolbarContext>{toolbarContext}</ToolbarContext> : null}
    {showModeToggle && (!presenting || editable) ? <Tooltip label={editable ? "Finish layout adjustments and return to the map" : "Adjust annotation cards and route geometry"}><ToolbarButton
      aria-pressed={editable}
      onClick={onToggleEditable}
    >{editable ? "Done" : modeToggleLabel ?? "Edit map"}</ToolbarButton></Tooltip> : null}
    <ToolbarActions>
      {editable ? <><ToolbarGroup>
        <Tooltip label="Undo"><ToolbarButton variant={iconVariant} aria-label="Undo" disabled={!canUndo} onClick={onUndo}>{presenting ? "Undo" : "↶"}</ToolbarButton></Tooltip>
        <Tooltip label="Redo"><ToolbarButton variant={iconVariant} aria-label="Redo" disabled={!canRedo} onClick={onRedo}>{presenting ? "Redo" : "↷"}</ToolbarButton></Tooltip>
      </ToolbarGroup><ToolbarRule /></> : null}
      {!presenting || editable ? <ToolbarGroup>
        <Tooltip label="Zoom map in"><ToolbarButton variant={iconVariant} aria-label="Zoom in" onClick={() => onZoom(1.15)}>{presenting ? "Map +" : "+"}</ToolbarButton></Tooltip>
        <Tooltip label="Zoom map out"><ToolbarButton variant={iconVariant} aria-label="Zoom out" onClick={() => onZoom(1 / 1.15)}>{presenting ? "Map −" : "−"}</ToolbarButton></Tooltip>
        <Tooltip label="Fit the map viewport"><ToolbarButton onClick={onFit}>{presenting ? "Fit map" : "Fit"}</ToolbarButton></Tooltip>
      </ToolbarGroup> : null}
      {presenting && editable ? null : editable ? toolbarAction : viewToolbarAction}
    </ToolbarActions>
  </Toolbar>;
}
