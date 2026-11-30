import { frameEnvelope } from "./mapContext.js";
import { validateFrameDocument } from "./frameTemplates.js";

/** Partition shared stations at scope boundaries so no route inherits outside articles.
 * Overlapping frames share the same station identity and coordinates.
 */
export function sharedFrameStations(base, scopes) {
  const projections = new Map(base.frame.projections.map((item) => [item.articleId, item]));
  const stations = base.frame.stations.flatMap((station) => {
    const groups = new Map();
    for (const id of station.articleIds) {
      const membership = scopes.map((scope, index) => scope.has(id) ? index : -1).filter((index) => index >= 0).join(",");

      if (!groups.has(membership)) groups.set(membership, []);
      groups.get(membership).push(id);
    }
    return [...groups.values()].map((articleIds) => {
      const members = articleIds.map((id) => projections.get(id));
      const average = (read) => members.reduce((sum, item) => sum + read(item), 0) / members.length;
      return { ...station, id: `${station.id}:scope:${articleIds.slice().sort().map(encodeURIComponent).join("|")}`,
        articleIds, position: { x: average((p) => p.position.x), y: average((p) => p.position.y) },
        semanticY: average((p) => p.semanticY), timeMs: average((p) => p.timeMs) };
    });
  });
  return stations;
}

export function partitionFrameSpace(base, definitions, scopes) {
  const stations = sharedFrameStations(base, scopes);
  return definitions.map((definition, index) => {
    const scope = scopes[index];
    if (!scope.size) throw new Error(`Frame “${definition.title}” contains no articles.`);
    const document = structuredClone(base);
    document.frame = { ...document.frame, id: `${base.frame.id}:${definition.key}`,
      template: { ...document.frame.template, name: definition.title },
      scope: { kind: "article_ids", source: definition.scope.kind, articleIds: [...scope].sort() },
      projections: base.frame.projections.filter(({ articleId }) => scope.has(articleId)),
      stations: stations.filter(({ articleIds }) => articleIds.every((id) => scope.has(id))), tracks: [] };
    return { key: definition.key, title: definition.title, document: validateFrameDocument(document) };
  });
}

function sameValue(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameValue(a[key], b[key]));
}

/** A compatibility presentation frame plus explicit, authoritative source frames. */
export function composeFrameDocuments(base, entries, plan) {
  const stations = new Map(), projections = new Map();
  const tracks = [];
  for (const entry of entries) {
    const frame = validateFrameDocument(entry.document).frame;
    if (!sameValue(frame.axes, base.frame.axes) || !sameValue(frame.resolution, base.frame.resolution)) {
      throw new Error("All scopes must share the same frame semantics and resolution.");
    }
    frame.stations.forEach((station) => {
      if (stations.has(station.id) && !sameValue(stations.get(station.id), station)) {
        throw new Error("Overlapping scopes must share identical stations.");
      }
      stations.set(station.id, station);
    });
    frame.projections.forEach((projection) => {
      if (projections.has(projection.articleId) && !sameValue(projections.get(projection.articleId), projection)) {
        throw new Error("Overlapping scopes must share identical article positions.");
      }
      projections.set(projection.articleId, projection);
    });
    tracks.push(...frame.tracks.map((track) => ({ ...track, key: `${entry.key}/${track.key}`,
      id: `${base.frame.id}:${entry.key}/${track.key}`, frameId: base.frame.id, sourceFrameKey: entry.key, sourceFrameId: frame.id })));
  }
  const document = structuredClone(base);
  document.frame = { ...document.frame, scope: { kind: "article_ids", source: "composed_frames", articleIds: [...projections.keys()].sort() },
    stations: [...stations.values()], projections: [...projections.values()], tracks };
  document.frame.envelope = frameEnvelope(document.frame);
  document.provenance = { ...document.provenance, mapPlan: plan,
    routeWarnings: entries.flatMap(({ title, document: child }) => (child.provenance.routeWarnings ?? []).map((warning) => `${title}: ${warning}`)) };
  const shared = base.map?.sharedFrame ?? { ...base, map: undefined, frame: { ...base.frame, tracks: [] } };
  document.map = { schemaVersion: 1, kind: "map", space: plan.space, frames: entries, sharedFrame: shared };
  return validateFrameDocument(document);
}
