import { ContextEnvelope } from "@/client/features/map/ContextEnvelope";

export function NarrativeCanvasOverlays({ axisGuideRef, canvasCue, contextEnvelope }) {
  return <>
    {axisGuideRef ? <svg
      ref={axisGuideRef}
      className="canvas-semantic-guide canvas-semantic-guide-inline"
      aria-hidden="true"
      preserveAspectRatio="none"
    /> : null}
    <ContextEnvelope
      axisLabels={contextEnvelope?.axisLabels}
      bounds={contextEnvelope?.bounds}
      presentation={contextEnvelope?.presentation}
      variant={contextEnvelope?.variant}
      verticalTime={contextEnvelope?.verticalTime}
    />
    {canvasCue ? <p className={`canvas-action-cue tone-${canvasCue.tone}`} role="status">
      {canvasCue.text}
    </p> : null}
  </>;
}
