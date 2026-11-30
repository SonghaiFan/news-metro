import { ScopePicker } from "@/client/features/context/ScopePicker";

export function MapScopeControl({ actions, model }) {
  if (!model.isVisible) return null;
  return <ScopePicker
    frames={model.scopeEntries}
    onRename={model.isFrameStage ? actions.renameScope : null}
    onDelete={actions.deleteScope}
    draft={model.draftScope}
    onNameChange={actions.updateDraftScopeName}
    onNew={model.isFrameStage ? actions.addScope : null}
    value={model.selectedValue}
    allowShared={model.isFrameStage && model.scopeCanvas}
    disabled={model.isDisabled}
    onChange={actions.selectContextElement}
  />;
}
