import {
  commitPreviewTopology,
  cropRoutesToFrame,
  frameDocumentStations,
  requestContextEdit,
  requestFrameDocument,
  requestFrameRoutes,
} from "@/lib/map/frameCompiler";
import { resolveDisplayPath } from "@/lib/map/displayPath";

function semanticRequest(parameters) {
  return parameters?.upperAnchor && parameters?.lowerAnchor
    ? {
      kind: "semantic_contrast",
      upper: parameters.upperAnchor,
      lower: parameters.lowerAnchor,
      upperArticleId: parameters.upperArticleId,
      lowerArticleId: parameters.lowerArticleId,
    }
    : { kind: "semantic_position" };
}

/** Compiles a new frame document and preserves routes that remain in scope. */
export async function compileFrameDocument({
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
}) {
  let plan = suppliedPlan;
  let preparedDocument = suppliedDocument;
  if (canvasEdit === "shared") {
    const oldAxis = currentPathModel.frameDocument.frame.axes.y;
    const hasSamePoles = (oldAxis.upper ?? "") === (parameters?.upperAnchor ?? "")
      && (oldAxis.lower ?? "") === (parameters?.lowerAnchor ?? "");
    preparedDocument = await requestContextEdit(currentPathModel.frameDocument, articles, {
      resolutionZoom: logicalView.resolutionZoom ?? logicalView.zoom,
      ...(!hasSamePoles ? { semantic: semanticRequest(parameters) } : {}),
    });
    plan = preparedDocument.provenance.mapPlan;
  }
  const compiledDocument = preparedDocument ?? await requestFrameDocument({
    articles,
    ...(plan ? { plan } : {}),
    template,
    parameters,
    context: {
      scopeArticleIds: plan ? articles.map(({ id }) => id) : scopeArticleIds,
      resolutionZoom: logicalView.resolutionZoom ?? logicalView.zoom,
      camera: {
        center: logicalView.center,
        zoom: logicalView.zoom,
        ...(logicalView.viewport ? { viewport: logicalView.viewport } : {}),
      },
    },
  });
  let frameDocument = plan ? compiledDocument : commitPreviewTopology(
    compiledDocument,
    previewStations,
    logicalView.resolutionZoom ?? logicalView.zoom,
    { verticalTime },
  );
  if (!plan && currentPathModel?.tracks.length) {
    const stations = frameDocumentStations(frameDocument, articles, { verticalTime });
    const croppedRoutes = cropRoutesToFrame(currentPathModel.tracks, stations, frameDocument.frame);
    frameDocument = await requestFrameRoutes(frameDocument, articles, croppedRoutes.map((route, index) => ({
      key: `cropped-${index + 1}`,
      label: route.label,
      select: {
        kind: "article_ids",
        articleIds: [...new Set(resolveDisplayPath(stations, route.pathDefinition).stations
          .flatMap((station) => station.members.map(({ article }) => article.id)))],
      },
      strategy: { kind: "article_order", direction: "ascending", maxStops: 0 },
    })));
  }
  return { frameDocument, plan };
}
