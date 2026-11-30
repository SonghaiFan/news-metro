/** Resolve intent against a corpus and an optional human constraint. Never widen it. */
export function resolveFrameScope(plan, articles, context = {}) {
  if (!Array.isArray(articles) || !articles.length) throw new Error("Coverage is required before defining a frame.");
  const corpus = new Set(articles.map(({ id }) => String(id)));
  if (corpus.size !== articles.length) throw new Error("Coverage article ids must be unique.");
  const check = (ids, label) => {
    if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) throw new Error(`${label} must contain unique article ids.`);
    for (const id of ids) if (!corpus.has(id)) throw new Error(`${label} references unknown article ${id}.`);
    return ids;
  };
  const constraint = context.scopeArticleIds === undefined ? null : new Set(check(context.scopeArticleIds, "Current frame"));
  const requested = plan.frame.scope.kind === "article_ids"
    ? check(plan.frame.scope.articleIds, "Plan scope") : [...corpus];
  const articleIds = requested.filter((id) => !constraint || constraint.has(id));
  if (!articleIds.length) throw new Error("The plan and current frame have no articles in common.");
  for (const route of plan.routes) {
    if (route.select.kind === "article_ids") check(route.select.articleIds, "Route selection");
  }
  const resolutionZoom = plan.frame.resolution.kind === "fixed"
    ? plan.frame.resolution.zoom
    : context.resolutionZoom ?? plan.frame.resolution.zoom ?? 1;
  if (!Number.isFinite(resolutionZoom) || resolutionZoom < 0.1 || resolutionZoom > 12) throw new Error("Frame resolution must be between 0.1 and 12.");
  return { ...context, scopeArticleIds: articleIds, resolutionZoom };
}

/** Inclusive polygon selection in project coordinates, independent of camera zoom. */
export function pointInPolygon(point, polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    const cross = (point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x);
    if (Math.abs(cross) < 1e-7 && point.x >= Math.min(a.x, b.x) && point.x <= Math.max(a.x, b.x)
      && point.y >= Math.min(a.y, b.y) && point.y <= Math.max(a.y, b.y)) return true;
    if ((a.y > point.y) !== (b.y > point.y)
      && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
