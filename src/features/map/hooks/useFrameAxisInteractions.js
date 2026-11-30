import { useCallback } from "react";
import {
  DEFAULT_FRAME_AXIS,
  frameAxisValueFromArticle,
} from "@/lib/context/frameAxisDefinition";

/** Owns semantic-axis editing and its reversible timeline-mode snapshot. */
export function useFrameAxisInteractions({
  appliedFrameAxis,
  articlesRef,
  frameAxisArticleIds,
  frameAxisDraft,
  frameAxisPickPole,
  markFrameDirty,
  mode,
  selectMapArticleRef,
  semanticPositionEnabled,
  semanticPositionSnapshotRef,
  setAppliedFrameAxis,
  setArticles,
  setFrameAxisArticleIds,
  setFrameAxisDraft,
  setFrameAxisPickPole,
  setReaderArticle,
  setSelected,
  setSemanticPositionEnabled,
  toast,
}) {
  const changeFrameAxisPole = useCallback((pole, value) => {
    markFrameDirty();
    setFrameAxisDraft((current) => ({ ...current, [pole]: value }));
    setFrameAxisArticleIds((current) => ({ ...current, [pole]: null }));
    setAppliedFrameAxis(null);
  }, [markFrameDirty, setAppliedFrameAxis, setFrameAxisArticleIds, setFrameAxisDraft]);

  const changeSemanticPosition = useCallback((isEnabled) => {
    if (isEnabled === semanticPositionEnabled) return;
    markFrameDirty();
    setFrameAxisPickPole(null);
    if (!isEnabled) {
      semanticPositionSnapshotRef.current = {
        axis: { ...frameAxisDraft },
        appliedAxis: appliedFrameAxis ? { ...appliedFrameAxis } : null,
        axisArticleIds: { ...frameAxisArticleIds },
        semanticYByArticle: new Map(
          articlesRef.current.map((article) => [article.id, article.semanticY]),
        ),
      };
      setSemanticPositionEnabled(false);
      setFrameAxisDraft({ ...DEFAULT_FRAME_AXIS });
      setAppliedFrameAxis(null);
      setFrameAxisArticleIds({ upper: null, lower: null });
      toast("Timeline mode: stations now align on the time baseline. Your meaning poles are kept until you turn Semantic position back on.", {
        tone: "success",
      });
      return;
    }
    const snapshot = semanticPositionSnapshotRef.current;
    setSemanticPositionEnabled(true);
    if (!snapshot) {
      toast("Choose two meanings and apply them to position articles by meaning.", { tone: "info" });
      return;
    }
    setFrameAxisDraft(snapshot.axis);
    setAppliedFrameAxis(snapshot.appliedAxis);
    setFrameAxisArticleIds(snapshot.axisArticleIds);
    setArticles((current) => current.map((article) => snapshot.semanticYByArticle.has(article.id)
      ? { ...article, semanticY: snapshot.semanticYByArticle.get(article.id) }
      : article));
    setSelected((current) => current && snapshot.semanticYByArticle.has(current.id)
      ? { ...current, semanticY: snapshot.semanticYByArticle.get(current.id) }
      : current);
    toast("Semantic position restored. Your meaning poles and article positions are back.", {
      tone: "success",
    });
  }, [appliedFrameAxis, articlesRef, frameAxisArticleIds, frameAxisDraft,
    markFrameDirty, semanticPositionEnabled, semanticPositionSnapshotRef,
    setAppliedFrameAxis, setArticles, setFrameAxisArticleIds, setFrameAxisDraft,
    setFrameAxisPickPole, setSelected, setSemanticPositionEnabled, toast]);

  const toggleFrameAxisArticlePick = useCallback((pole) => {
    setReaderArticle(null);
    setFrameAxisPickPole((current) => current === pole ? null : pole);
  }, [setFrameAxisPickPole, setReaderArticle]);

  const assignFrameAxisArticle = useCallback((article, articleIds = [], focus = {}) => {
    if (mode !== "frame" || !frameAxisPickPole || !article) return false;
    const value = frameAxisValueFromArticle(article);
    if (!value) {
      toast("This article has no title to use as a meaning pole.", { tone: "error" });
      return true;
    }
    const pole = frameAxisPickPole;
    markFrameDirty();
    setFrameAxisDraft((current) => ({ ...current, [pole]: value }));
    setFrameAxisArticleIds((current) => ({ ...current, [pole]: article.id }));
    setAppliedFrameAxis(null);
    setFrameAxisPickPole(null);
    selectMapArticleRef.current?.(article, articleIds, focus);
    toast(`${pole === "upper" ? "Top" : "Bottom"} pole set from the selected article.`, {
      tone: "success",
    });
    return true;
  }, [frameAxisPickPole, markFrameDirty, mode, selectMapArticleRef, setAppliedFrameAxis,
    setFrameAxisArticleIds, setFrameAxisDraft, setFrameAxisPickPole, toast]);

  return {
    assignFrameAxisArticle,
    changeFrameAxisPole,
    changeSemanticPosition,
    toggleFrameAxisArticlePick,
  };
}
