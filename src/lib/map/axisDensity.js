import {
  area,
  curveBasis,
  deviation as d3Deviation,
  max as d3Max,
  mean as d3Mean,
  range as d3Range,
} from "d3";

const DEFAULT_SAMPLE_COUNT = 64;

export function kernelDensity(values, extent, sampleCount = DEFAULT_SAMPLE_COUNT) {
  if (!Number.isFinite(extent) || extent <= 0) return [];
  const visibleValues = values.filter(
    (value) => Number.isFinite(value) && value >= 0 && value <= extent,
  );
  if (!visibleValues.length) return [];

  const deviation = d3Deviation(visibleValues) ?? 0;
  const bandwidth = Math.min(
    extent * 0.18,
    Math.max(
      extent / 120,
      1.06 * Math.max(deviation, extent * 0.015)
        * (visibleValues.length ** -0.2),
    ),
  );
  const count = Math.max(16, sampleCount);
  const samples = d3Range(count).map((index) => {
    const position = (index / (count - 1)) * extent;
    const density = d3Mean(visibleValues, (value) => {
      const distance = (position - value) / bandwidth;
      return Math.exp(-0.5 * distance * distance);
    });
    return { position, density };
  });
  const peak = Math.max(d3Max(samples, ({ density }) => density) ?? 0, 1e-9);
  return samples.map(({ position, density }) => ({
    position,
    density: density / peak,
  }));
}

export function densityAreaPath(values, extent, thickness, orientation = "x") {
  const density = kernelDensity(values, extent);
  if (!density.length || !Number.isFinite(thickness) || thickness <= 0) return "";
  const amplitude = Math.max(0, thickness - 1);

  if (orientation === "y") {
    return area()
      .curve(curveBasis)
      .y(({ position }) => position)
      .x0(thickness)
      .x1(({ density: value }) => thickness - value * amplitude)(density) ?? "";
  }

  return area()
    .curve(curveBasis)
    .x(({ position }) => position)
    .y0(thickness)
    .y1(({ density: value }) => thickness - value * amplitude)(density) ?? "";
}
