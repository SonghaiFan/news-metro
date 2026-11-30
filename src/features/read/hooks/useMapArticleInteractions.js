import { useCallback, useEffect, useRef } from "react";
import { mapDebug } from "@/lib/shared/mapDebug";
import { selectedArticleAtStation } from "@/lib/map/mapRelations";

/** Coordinates reader selection with map focus, travel, and grouped stations. */
export function useMapArticleInteractions({
  articles,
  assignFrameAxisArticle,
  hydrateArticleContent,
  mapInteractionMode,
  mapRelations,
  mode,
  selectMapArticleRef,
  selected,
  setHoveredId,
  setLinkedArticleIds,
  setMapFocusRequestId,
  setMapFocusShouldTravel,
  setMapFocusStationId,
  setMapFocusTravelTrackIds,
  setMapHoveredArticleIds,
  setReaderArticle,
  setSelected,
}) {
  const mapFocusRequestRef = useRef(0);
  const pendingReaderRef = useRef(null);
  const openReader = useCallback((article) => {
    setReaderArticle(article);
    hydrateArticleContent(article, { priority: true });
  }, [hydrateArticleContent, setReaderArticle]);
  const selectMapArticle = useCallback((article, articleIds = [], focus = {}) => {
    pendingReaderRef.current = null;
    const ids = [...new Set(articleIds.filter(Boolean))];
    const primary = article ?? articles.find((candidate) => candidate.id === ids[0]) ?? null;
    const stationId = focus.stationId
      ?? mapRelations?.articles?.[primary?.id]?.stationId
      ?? null;
    mapDebug("selection:state", {
      primaryArticleId: primary?.id ?? null,
      linkedArticleIds: ids.length ? ids : primary ? [primary.id] : [],
    });
    setSelected(primary);
    setMapFocusStationId(stationId);
    setMapFocusShouldTravel(Boolean(focus.travel));
    setMapFocusTravelTrackIds(focus.travelTrackIds ?? []);
    setLinkedArticleIds(ids.length ? ids : primary ? [primary.id] : []);
    setMapHoveredArticleIds([]);
    setHoveredId(null);
    const requestId = mapFocusRequestRef.current + 1;
    mapFocusRequestRef.current = requestId;
    setMapFocusRequestId(requestId);
    return requestId;
  }, [articles, mapRelations, setHoveredId, setLinkedArticleIds, setMapFocusRequestId,
    setMapFocusShouldTravel, setMapFocusStationId, setMapFocusTravelTrackIds,
    setMapHoveredArticleIds, setSelected]);
  selectMapArticleRef.current = selectMapArticle;

  const stationArticleIds = useCallback((article) => {
    const stationId = mapRelations?.articles?.[article?.id]?.stationId;
    const station = mapRelations?.stations.find((candidate) => candidate.id === stationId);
    return station?.readerArticleIds?.length
      ? station.readerArticleIds
      : station?.articleIds ?? (article?.id ? [article.id] : []);
  }, [mapRelations]);
  const requestExploreReader = useCallback((article, articleIds = [], focus = {}) => {
    if (mode === "edit" || mapInteractionMode === "edit") {
      selectMapArticle(article, articleIds, focus);
      return;
    }
    if (mode === "connect" || mapInteractionMode === "preview-edit") {
      selectMapArticle(article, articleIds, focus);
      openReader(article);
      return;
    }
    setReaderArticle(null);
    const linkedIds = articleIds.length ? articleIds : stationArticleIds(article);
    const requestId = selectMapArticle(article, linkedIds, { ...focus, travel: true });
    pendingReaderRef.current = { article, requestId };
  }, [mapInteractionMode, mode, openReader, selectMapArticle, setReaderArticle, stationArticleIds]);
  const selectMapNode = useCallback((article, articleIds = [], focus = {}) => {
    if (mode === "frame" && assignFrameAxisArticle(article, articleIds, focus)) return;
    const selectedAtStation = selectedArticleAtStation(selected, articleIds);
    selectMapArticle(selectedAtStation ?? article, articleIds, {
      ...focus,
      travel: mode === "explore",
    });
  }, [assignFrameAxisArticle, mode, selectMapArticle, selected]);
  const openMapNode = useCallback((article, articleIds = [], focus = {}) => {
    const target = selectedArticleAtStation(selected, articleIds) ?? article;
    selectMapArticle(target, articleIds, focus);
    if (target) openReader(target);
  }, [openReader, selectMapArticle, selected]);
  const openFeedArticleOnMap = useCallback((article) => {
    if (!assignFrameAxisArticle(article)) requestExploreReader(article);
  }, [assignFrameAxisArticle, requestExploreReader]);
  const selectReaderArticle = useCallback((article, articleIds = [], focus = {}) => {
    if (mode === "read") openReader(article);
    else requestExploreReader(article, articleIds, focus);
  }, [mode, openReader, requestExploreReader]);
  const selectStackedReaderArticle = useCallback((article, articleIds = []) => {
    setSelected(article);
    setLinkedArticleIds(articleIds.length ? articleIds : [article.id]);
    setMapHoveredArticleIds([]);
    setHoveredId(null);
    openReader(article);
  }, [openReader, setHoveredId, setLinkedArticleIds, setMapHoveredArticleIds, setSelected]);
  const handleMapTravelArrive = useCallback((focus, destination, requestId) => {
    const pending = pendingReaderRef.current;
    if (!pending || pending.requestId !== requestId) return;
    if (focus?.articleId !== pending.article.id || !destination) return;
    pendingReaderRef.current = null;
    openReader(pending.article);
  }, [openReader]);
  const openReadArticle = useCallback((article) => {
    pendingReaderRef.current = null;
    openReader(article);
  }, [openReader]);
  const closeReader = useCallback(() => setReaderArticle(null), [setReaderArticle]);
  useEffect(() => {
    if (mode !== "explore" || mapInteractionMode !== "view") pendingReaderRef.current = null;
  }, [mapInteractionMode, mode]);

  return {
    closeReader, handleMapTravelArrive, openFeedArticleOnMap, openMapNode,
    openReadArticle, selectMapNode, selectReaderArticle, selectStackedReaderArticle,
  };
}
