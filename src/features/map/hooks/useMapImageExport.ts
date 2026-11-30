"use client";

import { useCallback, useState, type RefObject } from "react";
import {
  exportMapImage,
  type ExportedMapImage,
} from "@/features/map/services/exportMapImage";

interface MapImageExportOptions {
  axisLabels: Array<{ label: string }>;
  axisSvgRef: RefObject<SVGSVGElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  fileName: string;
  frameBounds: { left: number; top: number; right: number; bottom: number } | null;
  mapModel: unknown;
  onSaved?: (image: ExportedMapImage) => void;
  presentation: { summary?: string | null; title?: string | null };
  verticalTime: boolean;
}

export function useMapImageExport(options: MapImageExportOptions): {
  exportError: string | null;
  isSaving: boolean;
  saveImage: () => Promise<void>;
} {
  const {
    axisLabels, axisSvgRef, canvasRef, fileName, frameBounds, mapModel, onSaved, presentation,
    verticalTime,
  } = options;
  const [exportError, setExportError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saveImage = useCallback(async (): Promise<void> => {
    const canvas = canvasRef.current;
    if (!canvas || !frameBounds || isSaving) return;
    setExportError(null);
    setIsSaving(true);
    try {
      const image = await exportMapImage({
        axisLabels,
        axisSvg: axisSvgRef.current,
        canvas,
        fileName,
        frameBounds,
        mapModel,
        presentation,
        verticalTime,
      });
      onSaved?.(image);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "The map image could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }, [
    axisLabels, axisSvgRef, canvasRef, fileName, frameBounds, isSaving, mapModel, onSaved,
    presentation, verticalTime,
  ]);
  return { exportError, isSaving, saveImage };
}
