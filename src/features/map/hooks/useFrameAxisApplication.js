import { useCallback } from "react";
import { requestJson } from "@/lib/http/requestJson";
import {
  frameAxisIsEmpty,
  frameAxisProblem,
  normalizeFrameAxis,
} from "@/lib/context/frameAxisDefinition";

/** Applies semantic-axis projections to the current article edition. */
export function useFrameAxisApplication({
  articles,
  exploreFrameState,
  frameAxisArticleIds,
  frameAxisDraft,
  frameAxisLoading,
  mapWorkflowBusy,
  setAppliedFrameAxis,
  setArticles,
  setFrameAxisLoading,
  setFrameAxisPickPole,
  setMapWork,
  setMapWorkflowBusy,
  setSelected,
  toast,
}) {
  return useCallback(async () => {
    const axis = normalizeFrameAxis(frameAxisDraft);
    const problem = frameAxisProblem(axis);
    if (frameAxisIsEmpty(axis) || problem || frameAxisLoading || mapWorkflowBusy) return;
    setFrameAxisLoading(true);
    setMapWorkflowBusy(true);
    setMapWork({
      kind: "axis",
      phase: "compute",
      stationCount: exploreFrameState.visibleStationCount
        || exploreFrameState.stationCount
        || articles.length,
    });
    toast("Positioning stations on the new meaning axis…", {
      id: "frame-axis", tone: "progress", duration: 0,
    });
    try {
      const result = await requestJson("/api/articles/axis", {
        articles,
        upperAnchor: axis.upper,
        lowerAnchor: axis.lower,
        upperArticleId: frameAxisArticleIds.upper,
        lowerArticleId: frameAxisArticleIds.lower,
      });
      const projectionById = new Map(
        (result.articles ?? []).map((article) => [article.id, article]),
      );
      const applyProjection = (article) => {
        const projection = projectionById.get(article.id);
        return projection ? {
          ...article,
          semanticY: projection.semanticY,
          axisScore: projection.axisScore,
          lowerSimilarity: projection.lowerSimilarity,
          upperSimilarity: projection.upperSimilarity,
          editorialVector: projection.editorialVector ?? article.editorialVector,
        } : article;
      };
      setArticles((current) => current.map(applyProjection));
      setSelected((current) => current ? applyProjection(current) : current);
      setAppliedFrameAxis(axis);
      setFrameAxisPickPole(null);
      toast("Semantic Y applied. Grouping and the context envelope have been updated. Lock the context when ready.", {
        id: "frame-axis", tone: "success",
      });
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : "Could not apply this axis.", {
        id: "frame-axis", tone: "error", duration: 6_000,
      });
    } finally {
      setFrameAxisLoading(false);
      setMapWorkflowBusy(false);
      setMapWork(null);
    }
  }, [articles, exploreFrameState, frameAxisArticleIds, frameAxisDraft,
    frameAxisLoading, mapWorkflowBusy, setAppliedFrameAxis, setArticles,
    setFrameAxisLoading, setFrameAxisPickPole, setMapWork, setMapWorkflowBusy,
    setSelected, toast]);
}
