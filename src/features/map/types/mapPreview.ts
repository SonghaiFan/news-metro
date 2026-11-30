import type { Article } from "@/domain/articles";
import type { RefObject } from "react";

export interface MapPreviewDocument {
  frame?: { id?: string };
}

export interface MetroMapPreviewOptions {
  articles: Article[];
  document?: MapPreviewDocument | null;
}

export interface MetroMapPreviewState {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  hasError: boolean;
  isReady: boolean;
}
