import type paper from "paper";

export interface AxisNode { point: paper.PointLike; article: { id: string } }
export interface SemanticLabel { value: number; label: string; detail: string }
export interface AxisSettings {
  x?: { domain?: [number, number] };
  y?: { kind?: string };
}
export interface SwarmPoint { id: string; sourceIndex: number; x: number; y: number }
export interface AxisRenderContext {
  axisScale?: number;
  xSvgElement: SVGSVGElement | null;
  ySvgElement: SVGSVGElement | null;
  canvasAxisSvg: SVGSVGElement | null;
  width: number;
  height: number;
  xRailHeight: number;
  yRailWidth: number;
  projectBounds: { leftX: number; rightX: number; topY: number; bottomY: number };
  projectedX: number[];
  projectedY: number[];
  xSwarm: SwarmPoint[];
  ySwarm: SwarmPoint[];
  activeClass: (point: SwarmPoint) => string;
  axes: AxisSettings | null;
  semanticLabels: SemanticLabel[];
  start: number;
  span: number;
}
