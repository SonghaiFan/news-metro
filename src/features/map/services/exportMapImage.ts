import { readPresentationView } from "@/lib/map/presentationViewState.js";
import { renderPresentationChrome } from "./renderPresentationChrome";
import {
  mapPaperAnnotationScreenRects,
  mapPaperScreenRect,
} from "@/features/map/utils/mapPaperGeometry.js";
import { layoutExploreCaption } from "@/features/map/utils/layoutExploreCaption";
import { renderHighResolutionMap } from "./renderHighResolutionMap";

interface FrameBounds { left: number; top: number; right: number; bottom: number }
interface AxisLabel { label: string }
interface MapPresentation { summary?: string | null; title?: string | null }
interface ExportMapImageOptions {
  axisLabels: AxisLabel[];
  axisSvg: SVGSVGElement | null;
  canvas: HTMLCanvasElement;
  fileName: string;
  frameBounds: FrameBounds;
  mapModel: unknown;
  presentation: MapPresentation;
  verticalTime: boolean;
}
export interface ExportedMapImage { dataUrl: string; fileName: string }

const EXPORT_SCALE = 4;

function safeFileName(value: string): string {
  const name = value.trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${name || "news-map"}.png`;
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not render the map axes."));
    image.src = source;
  });
}

async function drawAxisOverlay(
  context: CanvasRenderingContext2D,
  axisSvg: SVGSVGElement | null,
  sourceRect: { left: number; top: number; width: number; height: number },
): Promise<void> {
  if (!axisSvg) return;
  const clone = axisSvg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("viewBox", `${sourceRect.left} ${sourceRect.top} ${sourceRect.width} ${sourceRect.height}`);
  clone.setAttribute("width", String(sourceRect.width));
  clone.setAttribute("height", String(sourceRect.height));
  const styles = document.createElementNS("http://www.w3.org/2000/svg", "style");
  styles.textContent = [
    ".canvas-semantic-zero{stroke:#666;stroke-width:1.25}",
    ".canvas-time-axis-tick line{stroke:#666;stroke-width:1}",
    ".canvas-time-axis-tick text{fill:#555;font:calc(9px * var(--map-axis-scale, 1)) Arial,sans-serif}",
  ].join("");
  clone.prepend(styles);
  const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  try {
    const image = await loadImage(url);
    context.drawImage(image, 0, 0, sourceRect.width, sourceRect.height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function fittedLabel(context: CanvasRenderingContext2D, label: string, maxWidth: number): string {
  if (context.measureText(label).width <= maxWidth) return label;
  let result = label;
  while (result.length > 1 && context.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

function drawAxisDirections(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  labels: AxisLabel[],
  verticalTime: boolean,
): void {
  if (!labels.length) return;
  context.save();
  context.fillStyle = "#171916";
  context.font = "650 14px Arial, sans-serif";
  const maximumWidth = Math.max(80, width * 0.42);
  if (verticalTime) {
    context.textBaseline = "top";
    context.textAlign = "right";
    context.fillText(`${fittedLabel(context, labels[0].label, maximumWidth)} →`, width - 16, 15);
    context.textAlign = "left";
    context.fillText(`← ${fittedLabel(context, labels.at(-1)?.label ?? "", maximumWidth)}`, 16, 15);
  } else {
    context.textAlign = "right";
    context.textBaseline = "top";
    context.fillText(`${fittedLabel(context, labels[0].label, maximumWidth)} ↑`, width - 16, 15);
    context.textBaseline = "bottom";
    context.fillText(`${fittedLabel(context, labels.at(-1)?.label ?? "", maximumWidth)} ↓`, width - 16, height - 15);
  }
  context.restore();
}

function drawMapPresentation(
  context: CanvasRenderingContext2D,
  sourceRect: { left: number; top: number; width: number; height: number },
  obstacles: Array<{ bottom: number; left: number; right: number; top: number }>,
  presentation: MapPresentation,
): void {
  if (!presentation.title && !presentation.summary) return;
  const layout = layoutExploreCaption({
    card: {
      left: sourceRect.left,
      top: sourceRect.top,
      right: sourceRect.left + sourceRect.width,
      bottom: sourceRect.top + sourceRect.height,
    },
    obstacles,
    summary: presentation.summary,
    title: presentation.title,
  });
  context.save();
  context.textAlign = "left";
  context.textBaseline = "top";
  context.fillStyle = "#163cff";
  context.font = "700 9px Arial, sans-serif";
  context.fillText("NARRATIVE MAP", layout.label.left, layout.label.top);
  context.fillStyle = "#171916";
  context.font = "600 20px Georgia, serif";
  layout.titleLines.forEach((line) => context.fillText(line.text, line.left, line.top));
  context.fillStyle = "#666a66";
  context.font = "400 12px Arial, sans-serif";
  layout.summaryLines.forEach((line) => context.fillText(line.text, line.left, line.top));
  context.restore();
}

function downloadImage(canvas: HTMLCanvasElement, fileName: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }, "image/png");
}

export async function exportMapImage(options: ExportMapImageOptions): Promise<ExportedMapImage> {
  const {
    axisLabels, axisSvg, canvas, fileName, frameBounds, mapModel, presentation, verticalTime,
  } = options;
  const pageState = readPresentationView(canvas);
  const wrapper = canvas.closest(".article-node-frame")?.querySelector<HTMLElement>(".presentation-wrapper");
  if (pageState && wrapper) {
    const page = pageState as {
      width: number;
      height: number;
      scale: number;
      scopeArticleIds?: string[] | null;
      viewport: { left: number; top: number; width: number; height: number };
    };
    const output = document.createElement("canvas");
    const density = 2;
    output.width = page.width * density;
    output.height = page.height * density;
    const context = output.getContext("2d");
    if (!context) throw new Error("The browser cannot create the presentation image.");
    await document.fonts.ready;
    const chrome = await renderPresentationChrome(wrapper, page.width, page.height);
    const map = await renderHighResolutionMap({
      mapModel,
      scale: density / page.scale,
      sourceRect: page.viewport,
    });
    if (!map) throw new Error("Could not render the map at export resolution.");
    context.scale(density, density);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, page.width, page.height);
    context.drawImage(map, page.width * .03, page.height * .33, page.width * .94, page.height * .50);
    context.save();
    context.translate(page.width * .03, page.height * .33);
    context.scale(1 / page.scale, 1 / page.scale);
    await drawAxisOverlay(context, axisSvg, page.viewport);
    context.restore();
    context.drawImage(chrome, 0, 0, page.width, page.height);
    const resolvedFileName = safeFileName(fileName);
    const dataUrl = output.toDataURL("image/png");
    downloadImage(output, resolvedFileName);
    return { dataUrl, fileName: resolvedFileName };
  }
  const paperRect = mapPaperScreenRect(frameBounds);
  if (!paperRect) throw new Error("The map frame is not ready to export.");
  const left = Math.max(0, paperRect.left);
  const top = Math.max(0, paperRect.top);
  const right = Math.min(canvas.clientWidth, paperRect.right);
  const bottom = Math.min(canvas.clientHeight, paperRect.bottom);
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  const sourceRect = { left, top, width, height };
  const output = document.createElement("canvas");
  output.width = Math.round(width * EXPORT_SCALE);
  output.height = Math.round(height * EXPORT_SCALE);
  const context = output.getContext("2d");
  if (!context) throw new Error("The browser cannot create the map image.");
  context.scale(EXPORT_SCALE, EXPORT_SCALE);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  await drawAxisOverlay(context, axisSvg, sourceRect);
  const vectorMap = await renderHighResolutionMap({
    mapModel,
    scale: EXPORT_SCALE,
    sourceRect,
  });
  if (vectorMap) {
    context.drawImage(vectorMap, 0, 0, width, height);
  } else {
    const sourceScaleX = canvas.width / Math.max(1, canvas.clientWidth);
    const sourceScaleY = canvas.height / Math.max(1, canvas.clientHeight);
    context.drawImage(
      canvas,
      left * sourceScaleX,
      top * sourceScaleY,
      width * sourceScaleX,
      height * sourceScaleY,
      0,
      0,
      width,
      height,
    );
  }
  drawAxisDirections(context, width, height, axisLabels, verticalTime);
  drawMapPresentation(context, sourceRect, mapPaperAnnotationScreenRects(), presentation);
  const resolvedFileName = safeFileName(fileName);
  const dataUrl = output.toDataURL("image/png");
  downloadImage(output, resolvedFileName);
  return { dataUrl, fileName: resolvedFileName };
}
