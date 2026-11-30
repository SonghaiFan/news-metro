/** Public module manifest shared by schema validation, discovery and the UI. */
export const ROUTE_FINDER_DEFINITIONS = Object.freeze([
  { id: "article_order", label: "Drawn article order", description: "Visit selected articles in the exact supplied order, retaining the first visit to each station.", version: 1, input: "ordered_articles" },
  { id: "chronological", label: "Publication order", description: "Follow the selected scope from earliest to latest publication.", version: 1, input: "scope", defaults: { direction: "ascending", maxStops: 0 } },
  { id: "coverage_path", label: "Coverage path", description: "Find a representative path through the articles in this scope.", version: 2, input: "scope", default: true, defaults: { direction: "ascending", maxStops: 8 } },
]);
