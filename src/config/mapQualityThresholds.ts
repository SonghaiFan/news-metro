import type { MetricThresholds } from "@/domain/mapQuality.ts";

export interface MapQualityThresholds {
  frameCoverage: MetricThresholds;
  dataInkRatio: MetricThresholds;
}

/**
 * Product policy for translating internal measurements into language an agent
 * can act on. Values are proportions from 0 to 1 and can be tuned without
 * changing the evaluator or agent prompt.
 */
export const MAP_QUALITY_THRESHOLDS: Readonly<MapQualityThresholds> = Object.freeze({
  frameCoverage: Object.freeze({
    veryLowMaximum: 0.15,
    lowMaximum: 0.35,
    highMinimum: 0.75,
    veryHighMinimum: 0.9,
  }),
  dataInkRatio: Object.freeze({
    veryLowMaximum: 0.025,
    lowMaximum: 0.05,
    highMinimum: 0.11,
    veryHighMinimum: 0.16,
  }),
});
