import { readPresentationView } from "@/lib/map/presentationViewState.js";
import paper from "paper";
import type { AxisNode, AxisRenderContext, AxisSettings, SemanticLabel } from "@/features/map/types/axes.ts";
import type { AxisSwarmCache } from "@/features/map/utils/axisSwarmCache.ts";
import { renderHorizontalTimeAxes } from "./renderHorizontalTimeAxes.ts";
import { renderVerticalTimeAxes } from "./renderVerticalTimeAxes.ts";

interface RenderAxesOptions {
  xSvgElement: SVGSVGElement | null;
  ySvgElement: SVGSVGElement | null;
  canvasAxisSvg: SVGSVGElement | null;
  nodes: AxisNode[];
  isVertical: boolean;
  semanticLabels: SemanticLabel[];
  axes: AxisSettings | null;
  activeArticles: { selectedId?: string | null; hoveredId?: string | null };
  start: number;
  span: number;
  swarmCache: AxisSwarmCache;
}

const renderers = { horizontal: renderHorizontalTimeAxes, vertical: renderVerticalTimeAxes };

export function renderMapAxes(options: RenderAxesOptions): void {
  const { xSvgElement, ySvgElement, nodes, swarmCache } = options;
  if (!paper.view?.viewSize) return;
  const { width, height } = paper.view.viewSize;
  const axisScale = readPresentationView(paper.view.element)?.scale ?? 1;
  options.canvasAxisSvg?.style.setProperty("--map-axis-scale", String(axisScale));
  const projected = nodes.map(node => paper.view.projectToView(node.point));
  const projectedX = projected.map(({ x }) => x >= 0 && x <= width ? x : Number.NaN);
  const projectedY = projected.map(({ y }) => y >= 0 && y <= height ? y : Number.NaN);
  const articleIds = nodes.map(node => node.article.id);
  const origin = paper.view.viewToProject(new paper.Point(0, 0));
  const context: AxisRenderContext = {
    ...options, xSvgElement, ySvgElement, width, height, axisScale,
    xRailHeight: Math.max(32, xSvgElement?.clientHeight || 0),
    yRailWidth: Math.max(56, ySvgElement?.clientWidth || 0),
    projectBounds: {
      leftX: origin.x, topY: origin.y,
      rightX: paper.view.viewToProject(new paper.Point(width, 0)).x,
      bottomY: paper.view.viewToProject(new paper.Point(0, height)).y,
    },
    projectedX, projectedY,
    xSwarm: swarmCache.layout(projectedX, articleIds, "x"),
    ySwarm: swarmCache.layout(projectedY, articleIds, "y"),
    activeClass: ({ id }) => `axis-swarm-point${id === options.activeArticles.selectedId
      || id === options.activeArticles.hoveredId ? " active" : ""}`,
  };
  renderers[options.isVertical ? "vertical" : "horizontal"](context);
}
