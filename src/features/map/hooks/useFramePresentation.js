import { useMemo } from "react";
import paper from "paper";
import { envelopeViewport } from "@/domain/mapContext";
import { connectorsAtZoom } from "@/lib/map/displayClusters";
import { MINOR_RADIUS } from "@/lib/map/displayResolution";
import { frameDocumentStations } from "@/lib/map/frameCompiler";
import { projectMapCamera, projectMapPoint } from "@/lib/map/mapProjection";
import { semanticAxisLabels } from "@/lib/map/semanticAxisLabels";
import { FULL_CROP_FRAME, reorientCropFrame } from "@/lib/map/cropFrame";

/** Projects immutable frame data into canvas and editor presentation values. */
export function useFramePresentation({
  articleById,
  articles,
  currentPathModel,
  draftScope,
  editSharedFrame,
  editingScopeKey,
  nodes,
  renderSurface,
  semanticAxis,
  semanticPositionEnabled,
  verticalTime,
}) {
  const compiledFrame = currentPathModel?.frameDocument?.frame ?? null;
  const scopeEntry = useMemo(() => draftScope
    ? { ...draftScope, document: { frame: { scope: { articleIds: [] }, stations: [] } } }
    : currentPathModel?.frameDocument?.map?.frames.find(({ key }) => key === editingScopeKey), [
    currentPathModel?.frameDocument, draftScope, editingScopeKey,
  ]);
  const scopeOnly = Boolean(scopeEntry) && !editSharedFrame;
  const sharedDocument = currentPathModel?.frameDocument?.map?.sharedFrame
    ?? currentPathModel?.frameDocument;
  const scopeNodes = useMemo(() => sharedDocument?.frame.projections.map((projection) => ({
    article: articleById.get(projection.articleId),
    semanticY: projection.semanticY,
    point: new paper.Point(projectMapPoint(projection.position, verticalTime)),
  })) ?? nodes, [articleById, nodes, sharedDocument, verticalTime]);
  const eligibleStationIds = useMemo(
    () => scopeEntry ? scopeEntry.document.frame.stations.map((station) => station.id) : null,
    [scopeEntry],
  );
  const sharedStations = useMemo(() => sharedDocument
    ? frameDocumentStations(sharedDocument, articles, { verticalTime })
    : null, [articles, sharedDocument, verticalTime]);
  const logicalLockedViewport = useMemo(() => currentPathModel?.frameDocument
    ? envelopeViewport(compiledFrame?.envelope)
      ?? currentPathModel.frameDocument.presentation?.camera
      ?? currentPathModel.view
      ?? null
    : null, [compiledFrame?.envelope, currentPathModel?.frameDocument, currentPathModel?.view]);
  const lockedViewport = useMemo(
    () => projectMapCamera(logicalLockedViewport, verticalTime),
    [logicalLockedViewport, verticalTime],
  );
  const frameEditorView = useMemo(() => projectMapCamera(
    currentPathModel?.frameEditor?.view
      ?? currentPathModel?.frameDocument?.presentation?.camera
      ?? logicalLockedViewport,
    verticalTime,
  ), [currentPathModel?.frameEditor?.view, logicalLockedViewport, verticalTime]);
  const frameEditorCrop = useMemo(() => {
    const editor = currentPathModel?.frameEditor;
    return editor?.crop
      ? reorientCropFrame(editor.crop, editor.verticalTime, verticalTime)
      : FULL_CROP_FRAME;
  }, [currentPathModel?.frameEditor, verticalTime]);
  const contextBounds = useMemo(() => {
    const bounds = compiledFrame?.envelope;
    if (!bounds) return null;
    const a = projectMapPoint({ x: bounds.left, y: bounds.top }, verticalTime);
    const b = projectMapPoint({ x: bounds.right, y: bounds.bottom }, verticalTime);
    return {
      left: Math.min(a.x, b.x),
      top: Math.min(a.y, b.y),
      right: Math.max(a.x, b.x),
      bottom: Math.max(a.y, b.y),
    };
  }, [compiledFrame?.envelope, verticalTime]);
  const otherScopeArticleIds = useMemo(() => currentPathModel?.frameDocument?.map?.frames
    .filter((entry) => editSharedFrame || entry.key !== editingScopeKey)
    .flatMap((entry) => entry.document.frame.scope.articleIds) ?? [], [
    currentPathModel?.frameDocument, editSharedFrame, editingScopeKey,
  ]);
  const scopeMemberships = useMemo(() => editSharedFrame
    ? currentPathModel?.frameDocument?.map?.frames.map((entry) => entry.document.frame.scope.articleIds) ?? []
    : [], [currentPathModel?.frameDocument, editSharedFrame]);
  const lockedScatterStations = useMemo(() => currentPathModel?.frameDocument
    ? frameDocumentStations(currentPathModel.frameDocument, articles, { verticalTime })
    : null, [articles, currentPathModel?.frameDocument, verticalTime]);
  const lockedScatterConnectors = useMemo(() => lockedScatterStations?.length && compiledFrame
    ? connectorsAtZoom(lockedScatterStations, compiledFrame.resolution.zoom, MINOR_RADIUS)
    : [], [compiledFrame, lockedScatterStations]);
  const timelinePreview = renderSurface === "frame" && !semanticPositionEnabled;
  const displayedSemanticAxis = timelinePreview
    ? { kind: "constant", value: 0 }
    : renderSurface === "frame" && editSharedFrame
      ? semanticAxis ?? compiledFrame?.axes?.y
      : compiledFrame?.axes?.y ?? semanticAxis;
  const yAxisLabels = useMemo(
    () => semanticAxisLabels(displayedSemanticAxis),
    [displayedSemanticAxis],
  );
  const axisNodes = useMemo(() => {
    if (!compiledFrame?.projections) return nodes;
    return compiledFrame.projections.map((projection) => {
      const point = projectMapPoint(projection.position, verticalTime);
      return {
        article: articleById.get(projection.articleId),
        semanticY: projection.semanticY,
        point: new paper.Point(point.x, point.y),
      };
    }).filter(({ article }) => article);
  }, [articleById, compiledFrame, nodes, verticalTime]);
  const scatterNodes = useMemo(() => {
    if (renderSurface === "frame") return nodes;
    const scopeArticleIds = currentPathModel?.frameDocument?.frame?.scope?.articleIds;
    if (!scopeArticleIds?.length) return nodes;
    const scope = new Set(scopeArticleIds);
    return nodes.filter(({ article }) => scope.has(article.id));
  }, [currentPathModel?.frameDocument, nodes, renderSurface]);
  const displayedAxes = timelinePreview
    ? { ...compiledFrame?.axes, y: { kind: "constant", value: 0 } }
    : renderSurface === "frame" && editSharedFrame && semanticAxis
      ? { ...compiledFrame?.axes, y: semanticAxis }
      : compiledFrame?.axes ?? (semanticAxis ? { y: semanticAxis } : null);

  return {
    axisNodes,
    compiledFrame,
    contextBounds,
    displayedAxes,
    eligibleStationIds,
    frameEditorCrop,
    frameEditorView,
    lockedScatterConnectors,
    lockedScatterStations,
    lockedViewport,
    otherScopeArticleIds,
    scatterNodes,
    scopeEntry,
    scopeMemberships,
    scopeNodes,
    scopeOnly,
    sharedStations,
    timelinePreview,
    yAxisLabels,
  };
}
