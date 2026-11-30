import { useMemo } from "react";
import { coverageGateReason } from "@/lib/coverage/coverageProgress";
import { frameResolutionSummary } from "@/lib/context/frameResolution";
import { presetCatalog } from "@/lib/plans/presetCatalog";

const contextDateFormatter = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatContextDateRange(startMs, endMs) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  const start = new Date(startMs);
  const end = new Date(endMs);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return `${contextDateFormatter.format(start)} - ${contextDateFormatter.format(end)}`;
}

export function useNewsMapPresentation({ actions, state }) {
  const { openStage } = actions;
  const {
    activeScope,
    appliedFrameAxis,
    articles,
    coverage,
    draftScope,
    editSharedFrame,
    exploreFrameState,
    frameAxisApplied,
    frameAxisDraft,
    generatedPresets,
    mode,
    nodeHoverPreview,
    presetSource,
    schemaDocument,
    scopeCanvas,
    scopeEntries,
    semanticPositionEnabled,
  } = state;
  const planCatalog = useMemo(
    () => presetCatalog({ generated: generatedPresets }),
    [generatedPresets],
  );
  const activeStage = mode === "create" ? "read" : mode === "edit" ? "connect" : mode;
  const presetName = presetSource?.name ?? null;
  const frameResolution = frameResolutionSummary(
    exploreFrameState.visibleArticleCount ?? exploreFrameState.articleCount ?? articles.length,
    exploreFrameState.visibleStationCount ?? exploreFrameState.stationCount,
  );
  const frameRange = formatContextDateRange(
    exploreFrameState.viewXStartMs,
    exploreFrameState.viewXEndMs,
  );
  const contextFacts = useMemo(() => {
    const articleIds = new Set(scopeCanvas && !editSharedFrame
      ? [
          ...scopeEntries
            .filter(({ key }) => key !== activeScope?.key || draftScope)
            .flatMap(({ document }) => document.frame.scope.articleIds),
          ...(exploreFrameState.articleIds ?? []),
        ]
      : exploreFrameState.articleIds ?? []);
    const timestamps = articles
      .filter(({ id }) => articleIds.has(id))
      .map(({ timestamp }) => Number(timestamp))
      .filter(Number.isFinite);
    const sharedFrame = schemaDocument?.map?.sharedFrame?.frame;
    return {
      upper: semanticPositionEnabled ? appliedFrameAxis?.upper ?? "" : "",
      lower: semanticPositionEnabled ? appliedFrameAxis?.lower ?? "" : "",
      semanticKind: semanticPositionEnabled ? schemaDocument?.frame?.axes?.y?.kind : "none",
      scopeCount: scopeEntries.length + (draftScope ? 1 : 0) || 1,
      articleCount: articleIds.size,
      stationCount: scopeCanvas && !editSharedFrame && sharedFrame
        ? sharedFrame.stations.filter(({ articleIds: stationArticleIds }) => (
            stationArticleIds.every((id) => articleIds.has(id))
          )).length
        : exploreFrameState.visibleStationCount,
      start: timestamps.length ? Math.min(...timestamps) : exploreFrameState.viewXStartMs,
      end: timestamps.length ? Math.max(...timestamps) : exploreFrameState.viewXEndMs,
    };
  }, [
    activeScope?.key, appliedFrameAxis, articles, draftScope, editSharedFrame,
    exploreFrameState, schemaDocument, scopeCanvas, scopeEntries,
    semanticPositionEnabled,
  ]);

  return {
    activeStage,
    axisPresetNote: presetSource
      ? `Changing the axis remaps the ${presetSource.name} context. Scope membership stays the same; grouping and the outer frame update.`
      : null,
    contextFacts,
    coverageGate: coverage.ready
      ? null
      : mode === "read" ? coverageGateReason(coverage) : "Read the coverage first.",
    frameResolution,
    isReadPanelVisible: activeStage === "read",
    lockedStationCount: exploreFrameState.visibleStationCount
      || exploreFrameState.stationCount
      || 0,
    nodeHoverArticle: nodeHoverPreview
      ? articles.find(({ id }) => id === nodeHoverPreview.articleId) ?? null
      : null,
    planCatalog,
    presetName,
    previousContext: {
      frame: {
        label: "Context",
        icon: "context",
        title: schemaDocument?.map?.frames.length > 1
          ? `${schemaDocument.map.frames.length} scopes defined`
          : "Context locked",
        details: [
          frameRange,
          frameAxisApplied && frameAxisDraft.upper && frameAxisDraft.lower
            ? `${frameAxisDraft.upper} / ${frameAxisDraft.lower}`
            : "Default meaning",
        ].filter(Boolean),
        actionLabel: "Edit context",
        onOpen: () => openStage("frame"),
      },
      connect: {
        label: "Routes",
        icon: "routes",
        title: "Routes saved",
        details: [presetName ? `${presetName} plan` : "Custom plan"],
        actionLabel: "Edit routes",
        onOpen: () => openStage("connect"),
      },
    },
  };
}
