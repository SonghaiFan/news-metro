"use client";

import { useEffect, useRef, useState } from "react";
import paper from "paper";
import { frameDocumentToPathModel } from "@/lib/map/frameCompiler";
import { DEFAULT_DRAW_SETTINGS } from "@/metroflow/editor/constants";
import { loadMap } from "@/metroflow/utils/serialize";
import {
  readSegmentRoutingContext,
  setSegmentRoutingContext,
} from "@/metroflow/core/segment";
import type { MetroMapPreviewOptions, MetroMapPreviewState } from "@/features/map/types/mapPreview";

const RENDER_SIZE = 192;
const RENDER_PADDING = 24;

/** Renders an isolated, non-interactive MetroFlow project for a Read thumbnail. */
export function useMetroMapPreview({
  articles,
  document,
}: MetroMapPreviewOptions): MetroMapPreviewState {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !document?.frame?.id) return undefined;
    const previousProject = paper.project;
    const previousRoutingContext = readSegmentRoutingContext();
    let previewProject: paper.Project | null = null;
    setHasError(false);
    setIsReady(false);
    try {
      previewProject = new paper.Project(canvas);
      previewProject.view.autoUpdate = false;
      const previewModel = frameDocumentToPathModel(document, articles, { verticalTime: false });
      const map = loadMap(previewModel.map);
      map.draw({
        ...DEFAULT_DRAW_SETTINGS,
        calcTextPositions: false,
        edgeLabels: false,
        editable: false,
        isEditable: () => false,
        text: false,
      });
      const bounds = previewProject.activeLayer.bounds;
      if (bounds.width > 0 && bounds.height > 0) {
        const available = RENDER_SIZE - RENDER_PADDING * 2;
        previewProject.view.zoom = Math.min(available / bounds.width, available / bounds.height);
        previewProject.view.center = bounds.center;
      }
      previewProject.view.update();
      setIsReady(true);
    } catch {
      setHasError(true);
    } finally {
      setSegmentRoutingContext(previousRoutingContext);
      previousProject?.activate();
    }
    return () => {
      const isPreviewActive = paper.project === previewProject;
      previewProject?.remove();
      if (isPreviewActive) previousProject?.activate();
    };
  }, [articles, document]);

  return { canvasRef, hasError, isReady };
}
