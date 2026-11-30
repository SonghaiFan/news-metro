import { useCallback } from "react";
import {
  frameDocumentToPathModel,
  requestScopeEdit,
} from "@/lib/map/frameCompiler";
import { unprojectMapCamera } from "@/lib/map/mapProjection";
import { compileFrameDocument } from "@/features/map/services/compileFrameDocument";

/** Compiles and commits a saved frame while retaining compatible route state. */
export function useFrameTemplateCommit({
  articleSetKey,
  articles,
  commitPathModel,
  currentPathModel,
  draftScope,
  editingScopeKey,
  latestPathModelRef,
  mapViewRef,
  onFrameLocked,
  rebuildMapWithRoutes,
  rememberMapView,
  setAddingTrack,
  setMapEditable,
  toast,
  verticalTime,
}) {
  return useCallback(async ({
    canvasEdit,
    cropFrame,
    document: suppliedDocument,
    frameEditorView: editorView,
    frameSummary,
    parameters,
    plan: suppliedPlan,
    previewStations,
    scopeArticleIds,
    selectedArticleIds,
    template,
    view,
  }) => {
    if (canvasEdit === "scope" || canvasEdit === "create") {
      const current = latestPathModelRef.current;
      const document = await requestScopeEdit(
        current.frameDocument,
        editingScopeKey,
        scopeArticleIds,
        fetch,
        draftScope ? { create: true, title: draftScope.title } : {},
      );
      const model = frameDocumentToPathModel(document, articles, { verticalTime });
      const tracks = model.tracks.map((track) => ({
        ...track,
        hidden: current.tracks.find((oldTrack) => oldTrack.id === track.id)?.hidden ?? false,
      }));
      commitPathModel({
        ...model,
        articleSetKey,
        view: mapViewRef.current.view ?? current.view,
        frameEditor: null,
        tracks,
      });
      setAddingTrack(false);
      setMapEditable(false);
      onFrameLocked?.(document, frameSummary);
      if (document.provenance.routeWarnings?.length) {
        toast(document.provenance.routeWarnings.join(" "), { tone: "info" });
      }
      return document;
    }
    const logicalView = unprojectMapCamera(view, verticalTime);
    const { frameDocument, plan } = await compileFrameDocument({
      articles,
      canvasEdit,
      currentPathModel,
      logicalView,
      parameters,
      previewStations,
      scopeArticleIds,
      suppliedDocument,
      suppliedPlan,
      template,
      verticalTime,
    });
    const compiledModel = frameDocumentToPathModel(frameDocument, articles, { verticalTime });
    const routes = compiledModel.tracks.map((route) => {
      const previous = canvasEdit ? currentPathModel?.tracks.find((oldRoute) =>
        oldRoute.key === route.key && oldRoute.sourceFrameKey === route.sourceFrameKey
      ) : null;
      return previous ? { ...route, hidden: previous.hidden, color: previous.color } : route;
    });
    const model = rebuildMapWithRoutes({
      ...compiledModel,
      articleSetKey,
      frameEditor: !plan && editorView && cropFrame ? {
        view: unprojectMapCamera(editorView, verticalTime),
        crop: { ...cropFrame },
        selectedArticleIds,
        verticalTime,
      } : null,
    }, routes, {
      view: plan ? compiledModel.view : editorView ?? compiledModel.view,
      revealRouteIds: compiledModel.revealTrackIds,
    });
    rememberMapView(model.view);
    commitPathModel({ ...model, articleSetKey });
    setMapEditable(false);
    setAddingTrack(false);
    const committedArticleIds = frameDocument.frame.scope.articleIds;
    onFrameLocked?.(frameDocument, {
      ...frameSummary,
      resolutionZoom: frameDocument.frame.resolution.zoom,
      articleCount: articles.length,
      stationCount: frameDocument.frame.stations.length,
      visibleArticleCount: committedArticleIds.length,
      visibleStationCount: frameDocument.frame.stations.length,
      articleIds: committedArticleIds,
    });
    return frameDocument;
  }, [articleSetKey, articles, commitPathModel, currentPathModel, draftScope, editingScopeKey,
    latestPathModelRef, mapViewRef, onFrameLocked, rebuildMapWithRoutes, rememberMapView,
    setAddingTrack, setMapEditable, toast, verticalTime]);
}
