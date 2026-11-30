import { axisBottom, axisRight, scaleLinear, scaleTime, select } from "d3";
import { densityAreaPath } from "@/lib/map/axisDensity.js";
import { wrapSemanticAxisLabel } from "@/lib/map/semanticAxisLabels.js";
import type { AxisRenderContext, SwarmPoint } from "@/features/map/types/axes.ts";
import { X_DISTRIBUTION_THICKNESS, Y_DISTRIBUTION_THICKNESS, X_WORLD_START,
  X_WORLD_SPAN, Y_WORLD_START, Y_WORLD_SPAN, axisDate } from "@/features/map/utils/axisGeometry.ts";

export function renderHorizontalTimeAxes(context: AxisRenderContext): void {
  const axisScale = context.axisScale ?? 1;
  const { projectBounds, xSvgElement, ySvgElement, canvasAxisSvg: canvasAxisElement, width, height,
    xRailHeight, yRailWidth, projectedX, projectedY, xSwarm, ySwarm, activeClass,
    axes, semanticLabels: yAxisLabels, start, span } = context;
  const xDistributionTop = xRailHeight - X_DISTRIBUTION_THICKNESS;
  const yDistributionLeft = yRailWidth - Y_DISTRIBUTION_THICKNESS;
  const xSvg = select(xSvgElement)
    .attr("viewBox", `0 0 ${width} ${xRailHeight}`);
  const leftProjectX = projectBounds.leftX;
  const rightProjectX = projectBounds.rightX;
  const compiledTimeDomain = axes?.x?.domain;
  const axisStart = Number.isFinite(compiledTimeDomain?.[0]) ? compiledTimeDomain![0] : start;
  const axisSpan = Number.isFinite(compiledTimeDomain?.[1])
    ? Math.max(compiledTimeDomain![1] - axisStart, 86_400_000)
    : span;
  const dateAtProjectX = (projectX: number) => new Date(
    axisStart + ((projectX - X_WORLD_START) / X_WORLD_SPAN) * axisSpan,
  );
  const xScale = scaleTime()
    .domain([dateAtProjectX(leftProjectX), dateAtProjectX(rightProjectX)])
    .range([0, width]);
  xSvg.selectAll<SVGGElement, null>("g.d3-axis-scale")
    .data([null])
    .join("g")
    .attr("class", "d3-axis-scale")
    .call(
      axisBottom(xScale)
        .ticks(Math.max(2, Math.floor(width / 220)))
        .tickFormat((value) => axisDate.format(Number(value)))
        .tickSizeOuter(0),
    );
  xSvg.selectAll("g.d3-kde")
    .data([null])
    .join("g")
    .attr("class", "d3-kde")
    .attr("transform", `translate(0, ${xDistributionTop})`)
    .selectAll("path")
    .data([projectedX])
    .join("path")
    .attr("d", densityAreaPath(projectedX, width, X_DISTRIBUTION_THICKNESS, "x"));
  xSvg.selectAll("g.d3-beeswarm")
    .data([null])
    .join("g")
    .attr("class", "d3-beeswarm")
    .attr("transform", `translate(0, ${xDistributionTop})`)
    .selectAll<SVGCircleElement, SwarmPoint>("circle")
    .data(xSwarm, ({ id }) => id)
    .join("circle")
    .attr("class", activeClass)
    .attr("cx", ({ x }) => x)
    .attr("cy", ({ y }) => X_DISTRIBUTION_THICKNESS + y)
    .attr("r", 1.5);
  const ySvg = select(ySvgElement)
    .attr("viewBox", `0 0 ${yRailWidth} ${height}`);
  const topProjectY = projectBounds.topY;
  const bottomProjectY = projectBounds.bottomY;
  const semanticAtProjectY = (projectY: number) =>
    1 - (2 * (projectY - Y_WORLD_START)) / Y_WORLD_SPAN;
  const yScale = scaleLinear()
    .domain([semanticAtProjectY(topProjectY), semanticAtProjectY(bottomProjectY)])
    .range([0, height]);
  const constantY = axes?.y?.kind === "constant";
  const visibleYLabels = yAxisLabels.filter(({ value }) => {
    const position = yScale(value);
    return position >= 0 && position <= height;
  });
  const yTickValues = visibleYLabels.map(({ value }) => value);
  const yLabelByValue = new Map(visibleYLabels.map((label) => [label.value, label]));
  const yAxis = ySvg.selectAll<SVGGElement, null>("g.d3-axis-scale")
    .data([null])
    .join("g")
    .attr("class", "d3-axis-scale")
    .call(
      axisRight(yScale)
        .tickValues(yTickValues)
        .tickFormat(() => "")
        .tickSizeOuter(0),
    );
  yAxis.selectAll<SVGTextElement, number>("g.tick text").each(function renderSemanticLabel(value) {
    const definition = yLabelByValue.get(value);
    if (!definition) return;
    const lines = wrapSemanticAxisLabel(definition.label);
    const position = yScale(value);
    const lineHeight = 9;
    const blockHeight = (lines.length + 1) * lineHeight;
    const y = position < blockHeight
      ? 3
      : position > height - blockHeight
        ? -blockHeight + 3
        : -blockHeight / 2 + 3;
    const text = select(this)
      .attr("class", "semantic-axis-copy")
      .attr("x", 7)
      .attr("y", y)
      .attr("dy", null)
      .attr("text-anchor", "start")
      .text(null);
    lines.forEach((line, index) => text.append("tspan")
      .attr("class", "semantic-axis-copy-label")
      .attr("x", 7)
      .attr("dy", index ? lineHeight : 0)
      .text(line));
    text.append("tspan")
      .attr("class", "semantic-axis-copy-detail")
      .attr("x", 7)
      .attr("dy", lineHeight)
      .text(definition.detail);
  });
  ySvg.selectAll("g.d3-kde")
    .data(constantY ? [] : [null])
    .join("g")
    .attr("class", "d3-kde")
    .attr("transform", `translate(${yDistributionLeft}, 0)`)
    .selectAll("path")
    .data([projectedY])
    .join("path")
    .attr("d", densityAreaPath(projectedY, height, Y_DISTRIBUTION_THICKNESS, "y"));
  ySvg.selectAll("g.d3-beeswarm")
    .data(constantY ? [] : [null])
    .join("g")
    .attr("class", "d3-beeswarm")
    .attr("transform", `translate(${yDistributionLeft}, 0)`)
    .selectAll<SVGCircleElement, SwarmPoint>("circle")
    .data(ySwarm, ({ id }) => id)
    .join("circle")
    .attr("class", activeClass)
    .attr("cx", ({ x }) => Y_DISTRIBUTION_THICKNESS + x)
    .attr("cy", ({ y }) => y)
    .attr("r", 1.5);
  ySvg.selectAll("text.d3-axis-direction").remove();
  
  const canvasAxisSvg = canvasAxisElement;
  if (canvasAxisSvg) {
    const zeroY = yScale(0);
    const canvasGuide = select(canvasAxisSvg)
      .attr("viewBox", `0 0 ${width} ${height}`);
    canvasGuide
      .selectAll("line.canvas-semantic-zero")
      .data(zeroY >= 0 && zeroY <= height ? [zeroY] : [])
      .join("line")
      .attr("class", "canvas-semantic-zero")
      .attr("x1", 0)
      .attr("x2", width)
      .attr("y1", (value) => value)
      .attr("y2", (value) => value);
    const timeTicks = zeroY >= 0 && zeroY <= height
      ? xScale.ticks(Math.max(2, Math.floor(width / 220)))
      : [];
    const canvasTicks = canvasGuide
      .selectAll<SVGGElement, Date>("g.canvas-time-axis-tick")
      .data(timeTicks, (value) => Number(value));
    canvasTicks.exit().remove();
    const enteredTicks = canvasTicks.enter()
      .append("g")
      .attr("class", "canvas-time-axis-tick");
    enteredTicks.append("line");
    enteredTicks.append("text");
    enteredTicks.merge(canvasTicks)
      .attr("class", "canvas-time-axis-tick")
      .attr("transform", (value) => `translate(${xScale(value)}, ${zeroY})`)
      .select("line")
      .attr("x1", 0)
      .attr("x2", 0)
      .attr("y1", -4 * axisScale)
      .attr("y2", 4 * axisScale);
    enteredTicks.merge(canvasTicks)
      .select("text")
      .attr("x", 0)
      .attr("y", 15 * axisScale)
      .attr("text-anchor", "middle")
      .text((value) => axisDate.format(Number(value)));
    canvasGuide.selectAll("text.canvas-time-axis-title").remove();
  }
}

