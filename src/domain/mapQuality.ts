import { MAP_QUALITY_THRESHOLDS } from "@/config/mapQualityThresholds.ts";

export type QualityLevel = "very_low" | "low" | "balanced" | "high" | "very_high";

export interface MetricThresholds {
  veryLowMaximum: number;
  lowMaximum: number;
  highMinimum: number;
  veryHighMinimum: number;
}

export interface MapQualityMeasurements {
  frameCoverage: number;
  dataInkRatio: number;
}

export interface QualitativeMetricFeedback {
  level: QualityLevel;
  assessment: string;
  recommendation: string;
}

export interface MapQualityFeedback {
  frameCoverage: QualitativeMetricFeedback;
  dataInkRatio: QualitativeMetricFeedback;
}

function assertProportion(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${name} must be a finite proportion from 0 to 1.`);
  }
}

export function classifyMetric(value: number, thresholds: MetricThresholds): QualityLevel {
  assertProportion(value, "Metric value");
  if (value < thresholds.veryLowMaximum) return "very_low";
  if (value < thresholds.lowMaximum) return "low";
  if (value >= thresholds.veryHighMinimum) return "very_high";
  if (value >= thresholds.highMinimum) return "high";
  return "balanced";
}

const FRAME_COVERAGE_LANGUAGE: Record<QualityLevel, Omit<QualitativeMetricFeedback, "level">> = {
  very_low: { assessment: "The map represents only a very small part of the available evidence.", recommendation: "Broaden the scopes and recover missing themes or time periods." },
  low: { assessment: "The map uses a limited part of the available evidence.", recommendation: "Add representative evidence unless the requested reading is intentionally narrow." },
  balanced: { assessment: "The map uses a focused but substantial share of the evidence.", recommendation: "Keep this coverage unless important themes are still missing." },
  high: { assessment: "The map represents most of the available evidence.", recommendation: "Check that peripheral stories are not weakening the narrative." },
  very_high: { assessment: "The map includes nearly all available evidence.", recommendation: "Reduce repetition if the route feels crowded or unfocused." },
};

const DATA_INK_LANGUAGE: Record<QualityLevel, Omit<QualitativeMetricFeedback, "level">> = {
  very_low: { assessment: "The map marks occupy very little of the presentation area.", recommendation: "Increase useful detail or tighten the composition." },
  low: { assessment: "The map feels visually sparse.", recommendation: "Increase detail, strengthen the route, or tighten the composition." },
  balanced: { assessment: "The map has a clear and comfortable visual density.", recommendation: "Keep this density while checking labels and route continuity." },
  high: { assessment: "The map is visually dense.", recommendation: "Check label collisions and consider grouping secondary evidence." },
  very_high: { assessment: "The map is likely overcrowded.", recommendation: "Reduce detail, group related evidence, or simplify routes." },
};

function feedback(
  value: number,
  thresholds: MetricThresholds,
  language: Record<QualityLevel, Omit<QualitativeMetricFeedback, "level">>,
): QualitativeMetricFeedback {
  const level = classifyMetric(value, thresholds);
  return { level, ...language[level] };
}

/** Returns agent-facing language without exposing the underlying measurements. */
export function describeMapQuality(measurements: MapQualityMeasurements): MapQualityFeedback {
  return {
    frameCoverage: feedback(
      measurements.frameCoverage,
      MAP_QUALITY_THRESHOLDS.frameCoverage,
      FRAME_COVERAGE_LANGUAGE,
    ),
    dataInkRatio: feedback(
      measurements.dataInkRatio,
      MAP_QUALITY_THRESHOLDS.dataInkRatio,
      DATA_INK_LANGUAGE,
    ),
  };
}
