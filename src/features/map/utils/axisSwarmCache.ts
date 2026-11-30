import { beeswarmLayout } from "@/lib/map/axisSwarm.js";
import type { SwarmPoint } from "@/features/map/types/axes.ts";

type Orientation = "x" | "y";
interface LayoutPoint { sourceIndex: number; x: number; y: number }
type Layout = (values: number[], orientation: Orientation, distance: number) => LayoutPoint[];
interface CachedSwarm { values: number[]; articleIds: string[]; points: SwarmPoint[] }
export interface AxisSwarmCache {
  layout: (values: number[], articleIds: string[], orientation: Orientation) => SwarmPoint[];
}

/** Only retain the latest projection per axis, bounded by the current corpus. */
export function createAxisSwarmCache(compute: Layout = beeswarmLayout): AxisSwarmCache {
  const cache: Partial<Record<Orientation, CachedSwarm>> = {};
  return {
    layout: (values, articleIds, orientation) => {
      const previous = cache[orientation];
      if (previous && previous.values.length === values.length
        && previous.articleIds.length === articleIds.length
        && values.every((value, index) => Object.is(value, previous.values[index]))
        && articleIds.every((id, index) => id === previous.articleIds[index])) return previous.points;
      const points = compute(values, orientation, 4.5)
        .map(point => ({ ...point, id: articleIds[point.sourceIndex] }));
      cache[orientation] = { values: [...values], articleIds: [...articleIds], points };
      return points;
    },
  };
}
