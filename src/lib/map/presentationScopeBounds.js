import { presentationScopeStations } from "@/lib/map/presentationScopeStations.js";
import paper from "paper";

/** Fit a scope's stations plus their rendered cards, leaders and connecting segments. */
export function presentationScopeBounds(serializedMap, articleIds) {
  if (!articleIds) return null;
  const stations = presentationScopeStations(serializedMap, articleIds);
  let bounds = null;
  const include = (rectangle) => { bounds = bounds ? bounds.unite(rectangle) : rectangle.clone(); };
  stations.forEach(station => {
    const point = new paper.Point(station.position);
    include(new paper.Rectangle(point.subtract([10, 10]), new paper.Size(20, 20)));
  });
  paper.project?.activeLayer?.getItems({ match: item => {
    const data = item.data;
    return stations.has(data?.stationId) || (data?.stationIds?.length && data.stationIds.every(id => stations.has(id)));
  }}).forEach(item => include(item.strokeBounds));
  return bounds;
}
