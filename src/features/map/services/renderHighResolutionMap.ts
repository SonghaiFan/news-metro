import paper from "paper";
import { DEFAULT_DRAW_SETTINGS } from "@/metroflow/editor/constants.js";
import {
  readSegmentRoutingContext,
  setSegmentRoutingContext,
} from "@/metroflow/core/segment.js";
import { loadMap } from "@/metroflow/utils/serialize.js";

interface SourceRect { left: number; top: number; width: number; height: number }

interface HighResolutionMapRenderOptions {
  mapModel: unknown;
  scale: number;
  sourceRect: SourceRect;
}

function waitForRasterImages(project: paper.Project): Promise<void> {
  const rasters = project.getItems({
    match: (item: paper.Item) => item instanceof paper.Raster,
  }).filter((item: paper.Item): item is paper.Raster => item instanceof paper.Raster);
  if (!rasters.length) return Promise.resolve();

  return Promise.all(rasters.map((raster) => new Promise<void>((resolve) => {
    if (raster.loaded) {
      resolve();
      return;
    }
    const existingOnLoad = raster.onLoad;
    const existingOnError = raster.onError;
    let isFinished = false;
    let timeout = 0;
    const finish = (): void => {
      if (isFinished) return;
      isFinished = true;
      window.clearTimeout(timeout);
      resolve();
    };
    timeout = window.setTimeout(finish, 1_200);
    raster.onLoad = () => {
      if (isFinished) return;
      existingOnLoad?.();
      finish();
    };
    raster.onError = () => {
      if (isFinished) return;
      existingOnError?.();
      finish();
    };
  }))).then(() => undefined);
}

export async function renderHighResolutionMap({
  mapModel,
  scale,
  sourceRect,
}: HighResolutionMapRenderOptions): Promise<HTMLCanvasElement | null> {
  const sourceProject = paper.project;
  const sourceView = paper.view;
  if (!sourceProject || !sourceView || !mapModel) return null;
  const sourceRoutingContext = readSegmentRoutingContext();
  const sourceCenter = sourceView.viewToProject(new paper.Point(
    sourceRect.left + sourceRect.width / 2,
    sourceRect.top + sourceRect.height / 2,
  ));
  const output = document.createElement("canvas");
  output.width = Math.round(sourceRect.width * scale);
  output.height = Math.round(sourceRect.height * scale);

  let exportProject: paper.Project | null = null;
  try {
    exportProject = new paper.Project(output);
    exportProject.view.autoUpdate = false;
    exportProject.view.center = sourceCenter;
    exportProject.view.zoom = sourceView.zoom * scale;
    const exportMap = loadMap(mapModel);
    exportMap.draw({
      ...DEFAULT_DRAW_SETTINGS,
      editable: false,
      isEditable: () => false,
      showAnnotationCards: true,
    });
    await waitForRasterImages(exportProject);
    exportProject.view.update();
    return output;
  } catch {
    return null;
  } finally {
    exportProject?.remove();
    sourceProject.activate();
    setSegmentRoutingContext(sourceRoutingContext);
  }
}
