export const MAX_PATH_MODEL_REVISIONS = 40;

function cloneValue(value) {
  return value == null ? value : structuredClone(value);
}

export function snapshotPathModel(model) {
  if (!model) return null;
  return {
    frameDocument: cloneValue(model.frameDocument),
    tracks: cloneValue(model.tracks ?? []),
    view: cloneValue(model.view ?? null),
    frameEditor: cloneValue(model.frameEditor ?? null),
    revealTrackIds: cloneValue(model.revealTrackIds ?? []),
  };
}

export function pathModelRevisionSignature(model) {
  if (!model) return "empty";
  try {
    return JSON.stringify({
      frameDocument: model.frameDocument,
      tracks: model.tracks?.map(({ id, hidden, color, pathDefinition }) => ({ id, hidden, color, pathDefinition })),
      view: model.view,
      frameEditor: model.frameEditor,
    });
  } catch {
    return null;
  }
}
