import { validateFrameDocument } from './frameTemplates.js';
import { normalizeMapPlan } from './mapPlans.js';
import { composeFrameDocuments } from './composeFrames.js';

/** A canvas selection changes membership on frozen shared stations, not their geometry. */
export function editMapScope({ document, frameKey, articleIds, create = false, remove = false, title }) {
  const next = structuredClone(validateFrameDocument(document));
  const plan = normalizeMapPlan(next.provenance.mapPlan);
  let entry = next.map?.frames.find(({ key }) => key === frameKey);
  if (create) {
    if (!next.map || !Array.isArray(plan.frames)) throw new Error('A shared frame is required to add a scope.');
    if (entry) throw new Error('The scope key already exists.');
    if (plan.frames.length >= 6) throw new Error('A map supports at most six scopes.');
    if (typeof frameKey !== 'string' || !/^[a-z0-9_-]{1,64}$/.test(frameKey)) throw new Error('Supply a valid scope key.');
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 80) throw new Error('Name the new scope using 1 to 80 characters.');
  }
  if (!create && !entry) throw new Error('Choose an existing scope to edit.');
  if (remove) {
    if (create) throw new Error('Cannot create and delete a scope together.');
    if (next.map.frames.length <= 1) throw new Error('Keep at least one scope in the context.');
    return composeFrameDocuments(next, next.map.frames.filter(frame => frame.key !== frameKey),
      { ...plan, frames: plan.frames.filter(frame => frame.key !== frameKey) });
  }
  if (!create && title !== undefined) {
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 80) throw new Error('Name the scope using 1 to 80 characters.');
    entry.title = title.trim();
    entry.document.frame.template.name = entry.title;
    entry.document.provenance.mapPlan.title = entry.title;
    plan.frames.find(frame => frame.key === frameKey).title = entry.title;
    if (articleIds === undefined) return composeFrameDocuments(next, next.map.frames, plan);
  }

  if (!Array.isArray(articleIds) || !articleIds.length || new Set(articleIds).size !== articleIds.length) {
    throw new Error('Select a non-empty set of unique article IDs.');
  }
  const shared = validateFrameDocument(next.map.sharedFrame ?? next).frame;
  const selected = new Set(articleIds);
  if (articleIds.some(id => !shared.scope.articleIds.includes(id))) throw new Error('Scope selection must stay inside the shared frame.');
  const stations = shared.stations.filter(station => station.articleIds.some(id => selected.has(id)));
  if (stations.some(station => station.articleIds.some(id => !selected.has(id)))) {
    throw new Error('Select complete stations at this resolution.');
  }
  const scope = { kind: 'article_ids', articleIds: [...selected].sort() };
  if (create) {
    const child = structuredClone(next.map.sharedFrame ?? next);
    delete child.map;
    child.frame = { ...shared, id: `${shared.id}:${frameKey}`, template: { ...shared.template, name: title.trim() }, tracks: [] };
    child.provenance = { ...child.provenance, frameKey, mapPlan: {
      schemaVersion: 3, kind: 'map_plan', title: title.trim(), summary: '', coverage: plan.coverage,
      frame: { ...plan.space, scope }, routes: [],
    } };
    entry = { key: frameKey, title: title.trim(), document: child };
    next.map.frames.push(entry);
    plan.frames.push({ key: frameKey, title: title.trim(), scope, routes: [] });
  }
  const stationIds = new Set(stations.map(station => station.id));
  const warnings = [];
  const tracks = entry.document.frame.tracks.flatMap(track => {
    const stops = track.stationIds.filter(id => stationIds.has(id));
    if (stops.length < 2) { warnings.push(`${track.label}: removed because fewer than two stops remain.`); return []; }
    return [{ ...track, stationIds: stops }];
  });
  entry.document.frame = { ...entry.document.frame, scope, stations,
    projections: shared.projections.filter(p => selected.has(p.articleId)), tracks };
  const kept = new Set(tracks.map(track => track.key));
  const definition = plan.frames.find(frame => frame.key === frameKey);
  definition.scope = scope;
  definition.routes = definition.routes.filter(route => kept.has(route.key));
  entry.document.provenance.mapPlan.frame.scope = scope;
  entry.document.provenance.mapPlan.routes = definition.routes;
  entry.document.provenance.routeWarnings = warnings;
  return composeFrameDocuments(next, next.map.frames, plan);
}
