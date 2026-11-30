import { normalizeMapPlan } from './mapPlans.js';

/** A frame is the derived envelope of the articles in every scope, never a selection gesture. */
export function contextEnvelope(points, resolutionZoom = 1) {
  const positions = points.filter(point => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  if (!positions.length) return null;
  const padding = 24 / Math.max(0.1, resolutionZoom);
  return { left: Math.min(...positions.map(p => p.x)) - padding, top: Math.min(...positions.map(p => p.y)) - padding,
    right: Math.max(...positions.map(p => p.x)) + padding, bottom: Math.max(...positions.map(p => p.y)) + padding };
}

export function frameEnvelope(frame) {
  return contextEnvelope([...frame.projections.map(p => p.position), ...frame.stations.map(s => s.position)], frame.resolution.zoom);
}

export function envelopeViewport(bounds) {
  return bounds ? { center: { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 }, zoom: 1,
    viewport: { width: bounds.right - bounds.left, height: bounds.bottom - bounds.top } } : null;
}

/** Context edits keep scope membership. Semantic queries have already resolved to stored article IDs. */
export function contextEditPlan(document, { resolutionZoom, semantic } = {}) {
  const plan = structuredClone(document.provenance.mapPlan);
  if (!plan.frames) throw new Error('Context editing requires a compiled map schema.');
  if (resolutionZoom !== undefined) plan.space.resolution = { kind: 'fixed', zoom: resolutionZoom };
  if (semantic !== undefined) plan.space.axes.y = semantic;
  plan.frames = plan.frames.map(definition => {
    const frame = document.map.frames.find(entry => entry.key === definition.key).document.frame;
    return { ...definition, scope: { kind: 'article_ids', articleIds: [...frame.scope.articleIds] },
      routes: definition.routes.map(route => route.select.kind.startsWith('semantic_') ? { ...route,
        select: { kind: 'article_ids', articleIds: frame.tracks.find(track => track.key === route.key)?.stationIds.flatMap(id => frame.stations.find(station => station.id === id).articleIds) ?? frame.scope.articleIds },
      } : route),
    };
  });
  return normalizeMapPlan(plan);
}
