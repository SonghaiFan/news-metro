import paper from "paper";
import { contextEnvelope } from "@/domain/mapContext";
import { frameViewRange } from "@/lib/map/frameViewRange";
import { MINOR_RADIUS } from "@/lib/map/displayResolution";

/** Derives and publishes the current Frame snapshot from Paper geometry. */
export function createScatterFrameController({
  articles,
  canvas,
  contextOtherArticleIds,
  cropFrameRef,
  cropRootRef,
  frameCommitActiveRef,
  frameRef,
  getResolution,
  getResolutionZoom,
  nodesRef,
  onFrameStateChangeRef,
  onViewChangeRef,
  readOnlyPreview,
  selectedScopeRef,
  setEnvelope,
  setVisibleCount,
  verticalTime,
}) {
  let lastFrameSummaryKey = "";
  let lastVisibleCount = -1;

  const cropViewports = () => {
    const canvasBounds = canvas.getBoundingClientRect();
    const rootBounds = cropRootRef.current?.getBoundingClientRect();
    const frame = cropFrameRef.current;
    const viewport = {
      left: 0,
      top: 0,
      right: paper.view.viewSize.width,
      bottom: paper.view.viewSize.height,
    };
    if (!readOnlyPreview) return { frame: viewport, surface: viewport };
    const frameInside = (surface) => {
      const width = surface.right - surface.left;
      const height = surface.bottom - surface.top;
      return {
        left: surface.left + frame.left * width,
        top: surface.top + frame.top * height,
        right: surface.left + frame.right * width,
        bottom: surface.top + frame.bottom * height,
      };
    };
    if (!rootBounds?.width || !rootBounds?.height || !canvasBounds.width || !canvasBounds.height) {
      return { frame: frameInside(viewport), surface: viewport };
    }
    const scaleX = paper.view.viewSize.width / canvasBounds.width;
    const scaleY = paper.view.viewSize.height / canvasBounds.height;
    const rootLeft = (rootBounds.left - canvasBounds.left) * scaleX;
    const rootTop = (rootBounds.top - canvasBounds.top) * scaleY;
    const surface = {
      left: rootLeft,
      top: rootTop,
      right: rootLeft + rootBounds.width * scaleX,
      bottom: rootTop + rootBounds.height * scaleY,
    };
    return { frame: frameInside(surface), surface };
  };

  const selectedViewport = (fallback) => {
    if (!selectedScopeRef.current) return fallback;
    const selectedPoints = nodesRef.current
      .filter(({ article }) => selectedScopeRef.current.has(article.id))
      .map(({ point }) => paper.view.projectToView(point));
    if (!selectedPoints.length) return fallback;
    return {
      left: Math.min(...selectedPoints.map(({ x }) => x)) - 24,
      right: Math.max(...selectedPoints.map(({ x }) => x)) + 24,
      top: Math.min(...selectedPoints.map(({ y }) => y)) - 24,
      bottom: Math.max(...selectedPoints.map(({ y }) => y)) + 24,
    };
  };

  const refresh = () => {
    const { stations, connectors } = getResolution();
    const viewport = selectedViewport(cropViewports().frame);
    const visibleStations = stations.filter(({ center, members }) => {
      if (selectedScopeRef.current) {
        return members.every(({ article }) => selectedScopeRef.current.has(article.id));
      }
      const point = paper.view.projectToView(center);
      return point.x >= viewport.left - MINOR_RADIUS
        && point.x <= viewport.right + MINOR_RADIUS
        && point.y >= viewport.top - MINOR_RADIUS
        && point.y <= viewport.bottom + MINOR_RADIUS;
    });
    const visibleIds = new Set(visibleStations.map(({ id }) => id));
    const visibleConnectors = connectors.filter(([first, second]) =>
      visibleIds.has(first.id) && visibleIds.has(second.id)
    );
    const projectBounds = new paper.Rectangle(
      paper.view.viewToProject(new paper.Point(viewport.left, viewport.top)),
      paper.view.viewToProject(new paper.Point(viewport.right, viewport.bottom)),
    );
    const frameWidth = Math.max(1, viewport.right - viewport.left);
    const frameHeight = Math.max(1, viewport.bottom - viewport.top);
    const cropZoom = Math.min(
      frameWidth / Math.max(1, projectBounds.width),
      frameHeight / Math.max(1, projectBounds.height),
    );
    const resolutionZoom = getResolutionZoom() ?? paper.view.zoom;
    const cameraView = {
      center: { x: paper.view.center.x, y: paper.view.center.y },
      zoom: paper.view.zoom,
      resolutionZoom,
      viewport: { width: paper.view.viewSize.width, height: paper.view.viewSize.height },
    };
    onViewChangeRef.current?.(cameraView);
    const articleIds = [...new Set(visibleStations.flatMap(({ members }) =>
      members.map(({ article }) => article.id)
    ))];
    if (readOnlyPreview) {
      const contextArticleIds = new Set([...contextOtherArticleIds, ...articleIds]);
      const bounds = contextEnvelope(
        nodesRef.current.filter(({ article }) => contextArticleIds.has(article.id)).map(({ point }) => point),
        resolutionZoom,
      );
      setEnvelope((current) => JSON.stringify(current) === JSON.stringify(bounds) ? current : bounds);
    }
    const frameSummary = {
      resolutionZoom,
      articleCount: nodesRef.current.length,
      stationCount: stations.length,
      visibleArticleCount: articleIds.length,
      visibleStationCount: visibleStations.length,
      articleIds,
      ...frameViewRange(projectBounds, articles, { verticalTime }),
    };
    frameRef.current = {
      stations: visibleStations,
      connectors: visibleConnectors,
      allStations: stations,
      allConnectors: connectors,
      view: readOnlyPreview ? {
        center: { x: projectBounds.center.x, y: projectBounds.center.y },
        zoom: cropZoom,
        resolutionZoom,
        viewport: { width: frameWidth, height: frameHeight },
      } : cameraView,
      editorView: cameraView,
      crop: { ...cropFrameRef.current },
      selectedArticleIds: selectedScopeRef.current ? [...selectedScopeRef.current] : null,
      summary: frameSummary,
    };
    const summaryKey = Object.values(frameSummary).join(":");
    if (summaryKey !== lastFrameSummaryKey) {
      lastFrameSummaryKey = summaryKey;
      if (!frameCommitActiveRef.current) onFrameStateChangeRef.current?.(frameSummary);
    }
    if (lastVisibleCount !== visibleStations.length) {
      lastVisibleCount = visibleStations.length;
      setVisibleCount(visibleStations.length);
    }
  };

  return { cropViewports, refresh };
}
