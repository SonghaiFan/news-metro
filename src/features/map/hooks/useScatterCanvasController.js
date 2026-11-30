import { useEffect, useRef, useState } from "react";
import { useResolutionModifier } from "@/features/map/hooks/useResolutionModifier";
import { useArticleIndex } from "@/features/read/hooks/useArticleIndex";

function useLatest(value) {
  const reference = useRef(value);
  useEffect(() => { reference.current = value; }, [value]);
  return reference;
}

/** Central React state and imperative references for the scatter canvas. */
export function useScatterCanvasController({
  articles,
  externalCanvasRef,
  fitInitialCropToArticles,
  hoveredId,
  initialCropFrame,
  initialDraftStationIds,
  initialLassoActive,
  initialScopeView,
  initialSelectedArticleIds,
  initialView,
  onDraftCountChange,
  onFrameEdit,
  onFrameSelectionChange,
  onFrameStateChange,
  onHoverArticles,
  onOpen,
  onResolutionEdit,
  onResolutionRequest,
  onSelect,
  onViewChange,
  readOnlyPreview,
  resolutionEditingDisabled,
  resolutionZoomEnabled,
  routeDrawing,
  selectedId,
  updateAxes,
}) {
  const localCanvasRef = useRef(null);
  const refs = {
    canvasRef: externalCanvasRef ?? localCanvasRef,
    safeAreaRef: useRef(null),
    nodesRef: useRef([]),
    frameRef: useRef({ stations: [], connectors: [], allStations: [], allConnectors: [], view: null, summary: null }),
    fitRef: useRef(null),
    resolutionZoomRef: useRef(null),
    setResolutionRef: useRef(null),
    appliedResolutionRequestRef: useRef(null),
    renderRef: useRef(null),
    hoverStationRef: useRef(null),
    selectedStationRef: useRef(null),
    draftStationIdsRef: useRef(new Set(initialDraftStationIds)),
    draftStationOrderRef: useRef([...initialDraftStationIds]),
    removeLastDraftStationRef: useRef(null),
    frameCommitActiveRef: useRef(false),
    cropFrameRef: useRef({ ...initialCropFrame }),
    cropRootRef: useRef(null),
    cropChangeRef: useRef(null),
    cropControlRef: useRef(null),
    cropEditedRef: useRef(false),
    frameIdleRecenterRef: useRef(null),
    selectedScopeRef: useRef(initialSelectedArticleIds
      ? new Set(initialSelectedArticleIds)
      : readOnlyPreview ? new Set(articles.map(({ id }) => id)) : null),
    onSelectRef: useLatest(onSelect),
    onOpenRef: useLatest(onOpen),
    onHoverArticlesRef: useLatest(onHoverArticles),
    onViewChangeRef: useLatest(onViewChange),
    onFrameStateChangeRef: useLatest(onFrameStateChange),
    onFrameSelectionChangeRef: useLatest(onFrameSelectionChange),
    onFrameEditRef: useLatest(onFrameEdit),
    updateAxesRef: useLatest(updateAxes),
    initialViewRef: useLatest(initialView),
    initialScopeViewRef: useLatest(initialScopeView),
    selectedRef: useLatest(selectedId),
    routeDrawingRef: useLatest(routeDrawing),
    resolutionZoomEnabledRef: useLatest(resolutionZoomEnabled),
    resolutionControlsRef: useLatest({
      disabled: resolutionEditingDisabled,
      onResolutionEdit,
      onResolutionRequest,
    }),
    externalHoverArticleRef: useRef(hoveredId),
  };
  const { articleByIdRef: latestArticleByIdRef } = useArticleIndex(articles);
  refs.latestArticleByIdRef = latestArticleByIdRef;

  const [lassoActive, setLassoActive] = useState(initialLassoActive);
  const [selectionShape, setSelectionShape] = useState("lasso");
  const [envelope, setEnvelope] = useState(null);
  const [selectedScopeCount, setSelectedScopeCount] = useState(
    initialSelectedArticleIds?.length ?? (readOnlyPreview ? articles.length : null),
  );
  const [visibleCount, setVisibleCount] = useState(0);
  const [draftCount, setDraftCount] = useState(initialDraftStationIds.length);
  const [initialCropReady, setInitialCropReady] = useState(
    Boolean(refs.selectedScopeRef.current) || !fitInitialCropToArticles,
  );
  const [pathMessage, setPathMessage] = useState("");
  const { isOptionHeld, modifierLabel } = useResolutionModifier(readOnlyPreview);

  useEffect(() => {
    onDraftCountChange?.(draftCount);
    return () => onDraftCountChange?.(0);
  }, [draftCount, onDraftCountChange]);
  useEffect(() => {
    setInitialCropReady(Boolean(refs.selectedScopeRef.current) || !fitInitialCropToArticles);
  }, [fitInitialCropToArticles, refs.selectedScopeRef]);
  useEffect(() => {
    refs.externalHoverArticleRef.current = hoveredId;
    refs.renderRef.current?.setExternalHover(hoveredId);
  }, [hoveredId, refs.externalHoverArticleRef, refs.renderRef]);

  return {
    actions: {
      setDraftCount, setEnvelope, setInitialCropReady, setLassoActive,
      setPathMessage, setSelectedScopeCount, setSelectionShape, setVisibleCount,
    },
    refs,
    state: {
      draftCount, envelope, initialCropReady, isOptionHeld, lassoActive,
      modifierLabel, pathMessage, selectedScopeCount, selectionShape, visibleCount,
    },
  };
}
