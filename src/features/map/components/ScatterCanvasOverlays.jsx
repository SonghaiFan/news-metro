import { ContextEnvelope } from "@/client/features/map/ContextEnvelope";
import { FrameLassoOverlay } from "@/features/map/components/FrameLassoOverlay";

export function ScatterCanvasOverlays({ actions, state }) {
  const {
    actionCue,
    axisGuideRef,
    envelope,
    lassoActive,
    readOnlyPreview,
    safeAreaRef,
    savedContextEnvelope,
    selectionShape,
  } = state;

  return <>
    {axisGuideRef ? <svg ref={axisGuideRef} className="canvas-semantic-guide canvas-semantic-guide-inline"
      aria-hidden="true" preserveAspectRatio="none" /> : null}
    <div ref={safeAreaRef} className="map-safe-area" aria-hidden="true" />
    {readOnlyPreview && lassoActive ? <FrameLassoOverlay
      key={selectionShape}
      shape={selectionShape}
      onCancel={actions.cancelScopeLasso}
      onComplete={actions.completeScopeLasso}
    /> : null}
    <ContextEnvelope
      bounds={readOnlyPreview ? envelope : savedContextEnvelope}
      variant={readOnlyPreview ? "frame" : "locked"}
    />
    {actionCue ? <p className={`canvas-action-cue tone-${actionCue.tone}`} role="status">{actionCue.text}</p> : null}
  </>;
}
