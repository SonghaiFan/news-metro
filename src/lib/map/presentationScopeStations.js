/** Resolve serialized stations by article membership, including compound stations. */
export function presentationScopeStations(serializedMap, articleIds) {
  if (!articleIds) return new Map();
  const articles = new Set(articleIds);
  const stations = new Map();
  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (value.id && value.position && [value.articleId, ...(value.articleIds ?? [])].some(id => articles.has(id))) {
      stations.set(value.id, value);
    }
    Object.values(value).forEach(child => {
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child === "object") visit(child);
    });
  };
  visit(typeof serializedMap === "string" ? JSON.parse(serializedMap) : serializedMap);
  return stations;
}
