import { useCallback, useEffect, useRef, useState } from "react";
import { userFacingError } from "@/lib/shared/userFacingError";

/** Applies a prepared Frame template once the scatter canvas has stable bounds. */
export function useFrameTemplateApplication({
  frameCommitActiveRef,
  frameRef,
  initialCropReady,
  onApplyFrameTemplate,
  onTemplateApplied,
  onTemplateStateChange,
  setPathMessage,
  templateRequest,
  visibleCount,
}) {
  const appliedTemplateRequestRef = useRef(null);
  const [applyingTemplate, setApplyingTemplate] = useState(false);
  const applyTemplate = useCallback(async (entry) => {
    const { crop, editorView, selectedArticleIds, stations, summary, view } = frameRef.current;
    if (!stations.length || !view) return false;
    frameCommitActiveRef.current = true;
    let applied = false;
    setApplyingTemplate(true);
    onTemplateStateChange?.(true);
    setPathMessage(`Building ${entry.name} frame...`);
    try {
      await onApplyFrameTemplate({
        canvasEdit: entry.canvasEdit,
        cropFrame: crop,
        document: entry.document,
        frameEditorView: editorView,
        frameSummary: summary,
        parameters: entry.parameters,
        plan: entry.plan,
        previewStations: stations,
        scopeArticleIds: stations.flatMap((station) => station.members.map(({ article }) => article.id)),
        selectedArticleIds,
        template: entry.template,
        view,
      });
      applied = true;
      setPathMessage("");
      return true;
    } catch (error) {
      setPathMessage(userFacingError(error));
      return false;
    } finally {
      if (!applied) frameCommitActiveRef.current = false;
      setApplyingTemplate(false);
      onTemplateStateChange?.(false);
    }
  }, [frameCommitActiveRef, frameRef, onApplyFrameTemplate, onTemplateStateChange, setPathMessage]);

  useEffect(() => {
    const requestKey = templateRequest?.requestKey;
    if (!requestKey || !visibleCount || !initialCropReady || applyingTemplate
      || appliedTemplateRequestRef.current === requestKey) return undefined;
    appliedTemplateRequestRef.current = requestKey;
    let active = true;
    applyTemplate(templateRequest).then((applied) => {
      if (!active) return;
      if (!applied) {
        appliedTemplateRequestRef.current = null;
        return;
      }
      onTemplateApplied?.();
    });
    return () => { active = false; };
  }, [applyTemplate, applyingTemplate, initialCropReady, onTemplateApplied, templateRequest, visibleCount]);

  return { applyingTemplate };
}
