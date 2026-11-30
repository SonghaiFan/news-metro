"use client";

import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { select } from "d3";
import { subscribeMetroViewChange } from "@/lib/map/metroflowView.js";
import { renderMapAxes } from "@/features/map/adapters/renderMapAxes";
import { createAxisSwarmCache } from "@/features/map/utils/axisSwarmCache";
import type { AxisNode, AxisSettings, SemanticLabel, SwarmPoint } from "@/features/map/types/axes";

interface ViewChange { source?: string; phase?: string }
interface MapAxesOptions {
  axisNodes: AxisNode[];
  verticalTime: boolean;
  yAxisLabels: SemanticLabel[];
  axes: AxisSettings | null;
  selectedId?: string | null;
  hoveredId?: string | null;
  start: number;
  span: number;
}
interface MapAxesController {
  xAxisSvgRef: RefObject<SVGSVGElement | null>;
  yAxisSvgRef: RefObject<SVGSVGElement | null>;
  canvasAxisSvgRef: RefObject<SVGSVGElement | null>;
  updateAxes: (change?: ViewChange | null) => void;
}

export function useMapAxes({ axisNodes, verticalTime, yAxisLabels, axes, selectedId, hoveredId,
  start, span }: MapAxesOptions): MapAxesController {
  const xAxisSvgRef = useRef<SVGSVGElement>(null);
  const yAxisSvgRef = useRef<SVGSVGElement>(null);
  const canvasAxisSvgRef = useRef<SVGSVGElement>(null);
  const frameRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastRenderRef = useRef(0);
  const activeRef = useRef({ axes, selectedId, hoveredId });
  activeRef.current = { axes, selectedId, hoveredId };
  const swarmCache = useMemo(() => createAxisSwarmCache(), []);
  const renderAxes = useCallback((): void => {
    renderMapAxes({
      xSvgElement: xAxisSvgRef.current, ySvgElement: yAxisSvgRef.current,
      canvasAxisSvg: canvasAxisSvgRef.current, nodes: axisNodes, isVertical: verticalTime,
      semanticLabels: yAxisLabels, axes: activeRef.current.axes,
      activeArticles: activeRef.current, start, span, swarmCache,
    });
  }, [axisNodes, verticalTime, yAxisLabels, start, span, swarmCache]);
  const updateAxes = useCallback((change: ViewChange | null = null): void => {
    const schedule = (): void => {
      if (frameRef.current !== null) return;
      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = null;
        lastRenderRef.current = performance.now();
        renderAxes();
      });
    };
    if (change?.source === "travel" && change.phase === "frame") {
      const remaining = 80 - (performance.now() - lastRenderRef.current);
      if (remaining > 0) {
        if (timerRef.current === null) timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          schedule();
        }, remaining);
        return;
      }
      schedule();
      return;
    }
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
    schedule();
  }, [renderAxes]);
  useEffect(() => {
    const unsubscribe = subscribeMetroViewChange(updateAxes);
    return () => { unsubscribe(); };
  }, [updateAxes]);
  useEffect(() => {
    updateAxes();
    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      frameRef.current = null;
      timerRef.current = null;
    };
  }, [updateAxes]);
  useEffect(() => {
    [xAxisSvgRef.current, yAxisSvgRef.current].forEach(element => {
      if (element) select(element).selectAll<SVGCircleElement, SwarmPoint>("circle.axis-swarm-point")
        .classed("active", ({ id }) => id === selectedId || id === hoveredId);
    });
  }, [selectedId, hoveredId]);
  return { xAxisSvgRef, yAxisSvgRef, canvasAxisSvgRef, updateAxes };
}
