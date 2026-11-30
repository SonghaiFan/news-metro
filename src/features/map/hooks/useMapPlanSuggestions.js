import { useEffect } from "react";
import { normalizePreset, PRESET_ORIGIN } from "@/lib/plans/presetCatalog";
import { streamMapPlanSuggestions } from "@/features/map/services/streamMapPlanSuggestions";

/** Requests supported map plans once an edition has complete article coverage. */
export function useMapPlanSuggestions({
  applyCuration,
  articlesRef,
  coverageReady,
  editionArticleLimit,
  editionComplete,
  editionQuery,
  editionWindowDays,
  keepArticleIdsRef,
  setGeneratedPresets,
  setPlanActivity,
  setPlanAsking,
  setPlanError,
  suggestionRetry,
  toast,
}) {
  useEffect(() => {
    if (!coverageReady || !editionQuery || !editionComplete) {
      setPlanAsking(false);
      setPlanActivity([]);
      return undefined;
    }
    let isActive = true;
    const abortController = new AbortController();
    setPlanAsking(true);
    setPlanActivity([]);
    setPlanError(null);
    const evidence = articlesRef.current.map(({
      id, title, timestamp, publisher, text, content_md, content_status,
    }) => ({
      id, title, timestamp, publisher, text, content_md,
      content_status: content_status === "ok" ? "ok" : "unavailable",
    }));
    streamMapPlanSuggestions({
      keywords: editionQuery,
      articles: evidence,
      keepArticleIds: [...keepArticleIdsRef.current],
      coverage: {
        queries: [editionQuery],
        windowDays: editionWindowDays,
        maxArticles: editionArticleLimit,
      },
    }, {
      signal: abortController.signal,
      onActivity: (activity) => {
        if (!isActive) return;
        setPlanActivity((current) => {
          const latest = current.at(-1);
          return latest?.stage === activity.stage && latest.message === activity.message
            ? current
            : [...current, activity];
        });
      },
    }).then((result) => {
      if (!isActive) return;
      const presets = (result.plans ?? []).map((entry) => normalizePreset({
        ...entry,
        origin: PRESET_ORIGIN.generated,
        question: editionQuery,
      })).filter(Boolean);
      // Articles and presets land together: a preset may use articles just added.
      applyCuration(result.curation);
      setGeneratedPresets(presets);
      if (!presets.length) {
        setPlanError(new Error("No supported schema found. You can build your own map."));
      }
    }).catch((reason) => {
      if (!isActive) return;
      setPlanError(reason);
      toast(reason.message, { id: "map-suggestions", tone: "error", duration: 8_000 });
    }).finally(() => {
      if (isActive) setPlanAsking(false);
    });
    return () => {
      isActive = false;
      abortController.abort();
    };
  // The article list is deliberately not a dependency: this run changes it, and
  // must not start itself again. A new search resets coverageReady instead.
  }, [applyCuration, articlesRef, coverageReady, editionArticleLimit, editionComplete,
    editionQuery, editionWindowDays, keepArticleIdsRef, setGeneratedPresets, setPlanActivity, setPlanAsking, setPlanError,
    suggestionRetry, toast]);
}
