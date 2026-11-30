import { axisBottom, axisRight, scaleLinear, scaleTime, select } from "d3";
import { densityAreaPath } from "@/lib/map/axisDensity.js";
import type { AxisRenderContext, SwarmPoint } from "@/features/map/types/axes.ts";
import { X_DISTRIBUTION_THICKNESS, Y_DISTRIBUTION_THICKNESS, X_WORLD_START,
  X_WORLD_SPAN, Y_WORLD_START, Y_WORLD_SPAN, axisDate, compactAxisLabel } from "@/features/map/utils/axisGeometry.ts";

export function renderVerticalTimeAxes({
  axisScale = 1,
  xSvgElement,
  projectBounds,
  ySvgElement,
  canvasAxisSvg,
  width,
  height,
  xRailHeight,
  yRailWidth,
  projectedX,
  projectedY,
  xSwarm,
  ySwarm,
  activeClass,
  axes,
  semanticLabels,
  start,
  span,
}: AxisRenderContext): void {
  const xDistributionTop = xRailHeight - X_DISTRIBUTION_THICKNESS;
  const yDistributionLeft = yRailWidth - Y_DISTRIBUTION_THICKNESS;
  const leftProjectX = projectBounds.leftX;
  const rightProjectX = projectBounds.rightX;
  const semanticAtProjectX = (projectX: number) =>
    (2 * (projectX - Y_WORLD_START)) / Y_WORLD_SPAN - 1;
  const xScale = scaleLinear()
    .domain([semanticAtProjectX(leftProjectX), semanticAtProjectX(rightProjectX)])
    .range([0, width]);
  const visibleLabels = semanticLabels.filter(({ value }) => {
    const position = xScale(value);
    return position >= 0 && position <= width;
  });
  const labelByValue = new Map(visibleLabels.map((label) => [label.value, label]));
  const constantSemantic = axes?.y?.kind === "constant";
  const xSvg = select(xSvgElement).attr("viewBox", `0 0 ${width} ${xRailHeight}`);
  xSvg.selectAll<SVGGElement, null>("g.d3-axis-scale")
    .data([null])
    .join("g")
    .attr("class", "d3-axis-scale")
    .call(axisBottom(xScale)
      .tickValues(visibleLabels.map(({ value }) => value))
      .tickFormat((value) => compactAxisLabel(labelByValue.get(Number(value))?.label))
      .tickSizeOuter(0));
  xSvg.selectAll("g.d3-kde")
    .data(constantSemantic ? [] : [null])
    .join("g")
    .attr("class", "d3-kde")
    .attr("transform", `translate(0, ${xDistributionTop})`)
    .selectAll("path")
    .data([projectedX])
    .join("path")
    .attr("d", densityAreaPath(projectedX, width, X_DISTRIBUTION_THICKNESS, "x"));
  xSvg.selectAll("g.d3-beeswarm")
    .data(constantSemantic ? [] : [null])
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

  const topProjectY = projectBounds.topY;
  const bottomProjectY = projectBounds.bottomY;
  const compiledTimeDomain = axes?.x?.domain;
  const axisStart = Number.isFinite(compiledTimeDomain?.[0]) ? compiledTimeDomain![0] : start;
  const axisSpan = Number.isFinite(compiledTimeDomain?.[1])
    ? Math.max(compiledTimeDomain![1] - axisStart, 86_400_000)
    : span;
  const dateAtProjectY = (projectY: number) => new Date(
    axisStart + ((projectY - X_WORLD_START) / X_WORLD_SPAN) * axisSpan,
  );
  const yScale = scaleTime()
    .domain([dateAtProjectY(topProjectY), dateAtProjectY(bottomProjectY)])
    .range([0, height]);
  const ySvg = select(ySvgElement).attr("viewBox", `0 0 ${yRailWidth} ${height}`);
  ySvg.selectAll<SVGGElement, null>("g.d3-axis-scale")
    .data([null])
    .join("g")
    .attr("class", "d3-axis-scale")
    .call(axisRight(yScale)
      .ticks(Math.max(2, Math.floor(height / 160)))
      .tickFormat((value) => axisDate.format(Number(value)))
      .tickSizeOuter(0));
  ySvg.selectAll("g.d3-kde")
    .data([null])
    .join("g")
    .attr("class", "d3-kde")
    .attr("transform", `translate(${yDistributionLeft}, 0)`)
    .selectAll("path")
    .data([projectedY])
    .join("path")
    .attr("d", densityAreaPath(projectedY, height, Y_DISTRIBUTION_THICKNESS, "y"));
  ySvg.selectAll("g.d3-beeswarm")
    .data([null])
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

  if (canvasAxisSvg) {
    const zeroX = xScale(0);
    const canvasGuide = select(canvasAxisSvg)
      .attr("viewBox", `0 0 ${width} ${height}`);
    canvasGuide
      .selectAll("line.canvas-semantic-zero")
      .data(zeroX >= 0 && zeroX <= width ? [zeroX] : [])
      .join("line")
      .attr("class", "canvas-semantic-zero")
      .attr("x1", (value) => value)
      .attr("x2", (value) => value)
      .attr("y1", 0)
      .attr("y2", height);
    const timeTicks = zeroX >= 0 && zeroX <= width
      ? yScale.ticks(Math.max(2, Math.floor(height / 160)))
      : [];
    const canvasTicks = canvasGuide
      .selectAll<SVGGElement, Date>("g.canvas-time-axis-tick")
      .data(timeTicks, (value) => Number(value));
    canvasTicks.exit().remove();
    const enteredTicks = canvasTicks.enter()
      .append("g")
      .attr("class", "canvas-time-axis-tick canvas-time-axis-tick-vertical");
    enteredTicks.append("line");
    enteredTicks.append("text");
    enteredTicks.merge(canvasTicks)
      .attr("class", "canvas-time-axis-tick canvas-time-axis-tick-vertical")
      .attr("transform", (value) => `translate(${zeroX}, ${yScale(value)})`)
      .select("line")
      .attr("x1", -4 * axisScale)
      .attr("x2", 4 * axisScale)
      .attr("y1", 0)
      .attr("y2", 0);
    enteredTicks.merge(canvasTicks)
      .select("text")
      .attr("x", 8 * axisScale)
      .attr("y", 3 * axisScale)
      .attr("text-anchor", "start")
      .text((value) => axisDate.format(Number(value)));
    canvasGuide.selectAll("text.canvas-time-axis-title").remove();
  }
}

