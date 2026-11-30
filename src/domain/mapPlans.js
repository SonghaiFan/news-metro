import { ROUTE_FINDER_DEFINITIONS } from "./routeFinders.js";

export const MAP_PLAN_SCHEMA_VERSION = 4;

const AXIS_KINDS = new Set(["none", "semantic_position", "semantic_contrast", "entity_contrast"]);
const SELECTOR_KINDS = new Set(["all", "semantic_positive", "semantic_negative", "mentions_entities", "article_ids"]);
const ROUTE_STRATEGIES = new Set(ROUTE_FINDER_DEFINITIONS.map(({ id }) => id));
const DIRECTIONS = new Set(["ascending", "descending"]);
const DENSITIES = new Set(["compact", "balanced", "spacious"]);
const DENSITY_RADII = Object.freeze({ compact: 6, balanced: 8, spacious: 12 });

export const MAP_CAPABILITIES = Object.freeze({
  schemaVersion: MAP_PLAN_SCHEMA_VERSION,
  ontology: Object.freeze({
    context: "Frame envelope of all scopes + resolution level + semantic Y",
    scope: "Stored article membership; rectangle and lasso use the same selection logic",
    frame: "Derived envelope enclosing articles in the union of every scope",
    semanticEdit: "Remap stored articles, regroup and recalculate the envelope; retain scope membership and resolution",
    resolutionEdit: "Regroup while preserving stored semantic positions and scope membership",
    connect: "Context is locked; route finders operate within its scopes",
  }),
  axes: Object.freeze({
    x: Object.freeze(["published_time"]),
    y: Object.freeze([...AXIS_KINDS]),
    anchors: Object.freeze(["text", "article", "inferred_entity"]),
  }),
  grouping: Object.freeze({
    kinds: Object.freeze(["visual_collision"]),
    densities: Object.freeze([...DENSITIES]),
    connectedStations: "compound",
  }),
  frameScopes: Object.freeze(["current_frame", "article_ids", "semantic_positive", "semantic_negative"]),
  composition: Object.freeze({ kind: "scopes_of_shared_frame", shared: ["axes", "resolution", "grouping"], independentFrames: false }),
  resolution: Object.freeze({ kinds: ["current_frame", "adaptive", "fixed"], minimumZoom: 0.1, maximumZoom: 12 }),
  selectors: Object.freeze([...SELECTOR_KINDS]),
  routeStrategies: Object.freeze([...ROUTE_STRATEGIES]),
  limits: Object.freeze({ maxFrames: 6, maxRoutes: 6, maxStopsPerRoute: 40, maxQueries: 3, maxArticles: 80 }),
});

const cleanText = (value, maximum = 200) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maximum);
const cleanAxisAnchor = (value) => cleanText(value).replace(/\s*[}\]]+,?\s*$/u, "").trim();

function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object.`);
  return value;
}

function knownKeys(value, allowed, label) {
  const unknown = Object.keys(value).find((key) => !allowed.includes(key));
  if (unknown) throw new Error(`${label} contains unknown field “${unknown}”.`);
}

function stringList(value, label, { maximum = 20, itemMaximum = 200 } = {}) {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
  return [...new Set(value.map((item) => cleanText(item, itemMaximum)).filter(Boolean))].slice(0, maximum);
}

function normalizeYAxis(raw) {
  const axis = object(raw, "frame.axes.y");
  knownKeys(axis, ["kind", "upper", "lower", "upperArticleId", "lowerArticleId", "entities"], "frame.axes.y");
  const kind = cleanText(axis.kind, 40);
  if (!AXIS_KINDS.has(kind)) throw new Error(`Unsupported Y axis kind “${kind || "(missing)"}”.`);
  const upper = cleanAxisAnchor(axis.upper);
  const lower = cleanAxisAnchor(axis.lower);
  const upperArticleId = cleanText(axis.upperArticleId, 500);
  const lowerArticleId = cleanText(axis.lowerArticleId, 500);
  const entities = stringList(axis.entities ?? [], "frame.axes.y.entities", { maximum: 2, itemMaximum: 120 });
  if (kind === "semantic_contrast" && !upper && !lower && !upperArticleId && !lowerArticleId) {
    throw new Error("A semantic contrast axis needs at least one text or article anchor.");
  }
  if (upper && lower && upper.localeCompare(lower, undefined, { sensitivity: "base" }) === 0) {
    throw new Error("A semantic contrast axis needs two different anchors.");
  }
  if (kind === "entity_contrast" && entities.length === 1) {
    throw new Error("An entity contrast axis needs two entities, or none so the compiler can infer them.");
  }
  return { kind, upper, lower, upperArticleId, lowerArticleId, entities };
}

function normalizeSelector(raw) {
  const selector = object(raw, "route.select");
  knownKeys(selector, ["kind", "entities", "articleIds"], "route.select");
  const kind = cleanText(selector.kind, 40);
  if (!SELECTOR_KINDS.has(kind)) throw new Error(`Unsupported route selector “${kind || "(missing)"}”.`);
  const entities = stringList(selector.entities ?? [], "route.select.entities", { maximum: 8, itemMaximum: 120 });
  const articleIds = stringList(selector.articleIds ?? [], "route.select.articleIds", { maximum: 200, itemMaximum: 500 });
  if (kind === "mentions_entities" && !entities.length) {
    // Empty means use the entities resolved by an entity axis.
  }
  if (kind === "article_ids" && !articleIds.length) throw new Error("An article_ids route selector cannot be empty.");
  return { kind, entities, articleIds };
}

function normalizeStrategy(raw) {
  const strategy = object(raw, "route.strategy");
  knownKeys(strategy, ["kind", "direction", "maxStops"], "route.strategy");
  const kind = cleanText(strategy.kind, 40);
  const direction = cleanText(strategy.direction, 20) || "ascending";
  const maxStops = Number(strategy.maxStops ?? 0);
  if (!ROUTE_STRATEGIES.has(kind)) throw new Error(`Unsupported route strategy “${kind || "(missing)"}”.`);
  if (!DIRECTIONS.has(direction)) throw new Error(`Unsupported route direction “${direction}”.`);
  if (!Number.isInteger(maxStops) || maxStops < 0 || maxStops > MAP_CAPABILITIES.limits.maxStopsPerRoute) {
    throw new Error(`route.strategy.maxStops must be an integer from 0 to ${MAP_CAPABILITIES.limits.maxStopsPerRoute}.`);
  }
  return { kind, direction, maxStops };
}

export function normalizeRoute(raw, index = 0) {
  const route = object(raw, `routes[${index}]`);
  knownKeys(route, ["key", "label", "select", "strategy"], `routes[${index}]`);
  const key = cleanText(route.key, 64).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  const label = cleanText(route.label, 80);
  if (!key || !label) throw new Error(`routes[${index}] needs a key and label.`);
  const select = normalizeSelector(route.select), strategy = normalizeStrategy(route.strategy);
  if (strategy.kind === "article_order" && select.kind !== "article_ids") throw new Error("Drawn article order requires an article_ids selection.");
  return { key, label, select, strategy };
}

function normalizeLegacyPlan(raw) {
  const plan = object(raw, "MapPlanSpec");
  knownKeys(plan, ["schemaVersion", "kind", "title", "summary", "coverage", "frame", "routes"], "MapPlanSpec");
  if (![2, 3, MAP_PLAN_SCHEMA_VERSION].includes(Number(plan.schemaVersion)) || plan.kind !== "map_plan") {
    throw new Error(`MapPlanSpec must use schema version ${MAP_PLAN_SCHEMA_VERSION}.`);
  }
  const coverage = object(plan.coverage, "coverage");
  knownKeys(coverage, ["queries", "windowDays", "maxArticles"], "coverage");
  const queries = stringList(coverage.queries, "coverage.queries", { maximum: MAP_CAPABILITIES.limits.maxQueries, itemMaximum: 80 });
  if (!queries.length) throw new Error("A map plan needs at least one coverage query.");
  const windowDays = Number(coverage.windowDays ?? 30);
  const maxArticles = Number(coverage.maxArticles ?? 80);
  if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 365) throw new Error("coverage.windowDays must be between 1 and 365.");
  if (!Number.isInteger(maxArticles) || maxArticles < 2 || maxArticles > MAP_CAPABILITIES.limits.maxArticles) throw new Error("coverage.maxArticles must be between 2 and 80.");

  const frame = object(plan.frame, "frame");
  knownKeys(frame, ["scope", "resolution", "axes", "grouping"], "frame");
  const scope = object(frame.scope, "frame.scope");
  knownKeys(scope, ["kind", "articleIds"], "frame.scope");
  if (!["current_frame", "article_ids"].includes(scope.kind)) throw new Error("Unsupported frame scope.");
  let normalizedScope = { kind: scope.kind };
  if (scope.kind === "article_ids") {
    if (!Array.isArray(scope.articleIds) || !scope.articleIds.length || scope.articleIds.length > 200
      || scope.articleIds.some((id) => typeof id !== "string" || !id.trim())
      || new Set(scope.articleIds).size !== scope.articleIds.length) throw new Error("Frame selection needs 1 to 200 unique article ids.");
    normalizedScope.articleIds = [...scope.articleIds];
  } else if (scope.articleIds !== undefined) throw new Error("current_frame cannot supply articleIds.");
  const resolution = frame.resolution ?? { kind: "current_frame" };
  knownKeys(object(resolution, "frame.resolution"), ["kind", "zoom"], "frame.resolution");
  if (!["current_frame", "adaptive", "fixed"].includes(resolution.kind)) throw new Error("Unsupported frame resolution.");
  if (resolution.kind === "fixed" && (!Number.isFinite(resolution.zoom) || resolution.zoom < 0.1 || resolution.zoom > 12)) throw new Error("Fixed resolution.zoom must be between 0.1 and 12.");
  if (resolution.kind === "adaptive" && resolution.zoom !== undefined
    && (!Number.isFinite(resolution.zoom) || resolution.zoom < 0.1 || resolution.zoom > 12)) throw new Error("Adaptive resolution.zoom must be between 0.1 and 12 when supplied.");
  if (resolution.kind === "current_frame" && resolution.zoom !== undefined) throw new Error("current_frame resolution cannot supply zoom.");
  const axes = object(frame.axes, "frame.axes");
  knownKeys(axes, ["x", "y"], "frame.axes");
  const x = object(axes.x, "frame.axes.x");
  knownKeys(x, ["kind", "direction"], "frame.axes.x");
  if (x.kind !== "published_time") throw new Error("Only published_time is currently supported on the X axis.");
  const xDirection = cleanText(x.direction, 20) || "ascending";
  if (!DIRECTIONS.has(xDirection)) throw new Error(`Unsupported X axis direction “${xDirection}”.`);
  const grouping = object(frame.grouping, "frame.grouping");
  knownKeys(grouping, ["kind", "density", "preserveConnections"], "frame.grouping");
  const density = cleanText(grouping.density, 20) || "balanced";
  if (grouping.kind !== "visual_collision") throw new Error("Only visual_collision grouping is currently supported.");
  if (!DENSITIES.has(density)) throw new Error(`Unsupported grouping density “${density}”.`);

  if (!Array.isArray(plan.routes) || plan.routes.length > MAP_CAPABILITIES.limits.maxRoutes) {
    throw new Error(`MapPlanSpec routes must contain at most ${MAP_CAPABILITIES.limits.maxRoutes} routes.`);
  }
  const routes = plan.routes.map(normalizeRoute);
  if (new Set(routes.map(({ key }) => key)).size !== routes.length) throw new Error("Every route key must be unique.");
  const normalizedY = normalizeYAxis(axes.y);
  if (routes.some(({ select }) => ["semantic_positive", "semantic_negative"].includes(select.kind))
    && normalizedY.kind !== "semantic_contrast") {
    throw new Error("Semantic-side route selectors require a semantic_contrast Y axis.");
  }
  if (routes.some(({ select }) => select.kind === "mentions_entities" && !select.entities.length)
    && normalizedY.kind !== "entity_contrast") {
    throw new Error("An empty mentions_entities selector requires an entity_contrast Y axis.");
  }

  return {
    schemaVersion: 3,
    kind: "map_plan",
    title: cleanText(plan.title, 80) || "News map",
    summary: cleanText(plan.summary, 240),
    coverage: { queries, windowDays, maxArticles },
    frame: {
      scope: normalizedScope,
      resolution: { ...resolution },
      axes: { x: { kind: "published_time", direction: xDirection }, y: normalizedY },
      grouping: {
        kind: "visual_collision",
        density,
        preserveConnections: grouping.preserveConnections !== false,
      },
    },
    routes,
  };
}

/** A map shares one coordinate space; frames constrain membership and own routes. */
export function planSpace(plan) { return plan.space ?? plan.frame; }
export function planFrames(plan) {
  return plan.frames ?? [{ key: "main", title: plan.title, scope: plan.frame.scope, routes: plan.routes }];
}
export function planRoutes(plan) { return planFrames(plan).flatMap(({ routes }) => routes); }

export function normalizeMapPlan(raw) {
  if (!raw?.frames) return normalizeLegacyPlan(raw);
  const plan = object(raw, "MapPlanSpec");
  knownKeys(plan, ["schemaVersion", "kind", "title", "summary", "coverage", "space", "frames"], "MapPlanSpec");
  if (plan.schemaVersion !== 4 || plan.kind !== "map_plan") throw new Error("Multi-frame plans require schemaVersion 4 and kind map_plan.");
  const space = object(plan.space, "space");
  knownKeys(space, ["axes", "resolution", "grouping"], "space");
  if (!Array.isArray(plan.frames) || !plan.frames.length || plan.frames.length > 6) throw new Error("A map needs one to six frames.");
  let shared;
  const frames = plan.frames.map((entry) => {
    knownKeys(object(entry, "frame"), ["key", "title", "scope", "routes"], "frame");
    const key = cleanText(entry.key, 64);
    if (!/^[a-z0-9_-]+$/.test(key)) throw new Error("Frame keys must use lowercase letters, digits, hyphens or underscores.");
    const scope = object(entry.scope, "frame.scope");
    knownKeys(scope, ["kind", "articleIds"], "frame.scope");
    if (!["current_frame", "article_ids", "semantic_positive", "semantic_negative"].includes(scope.kind)) throw new Error("Unsupported frame scope.");
    const semantic = scope.kind.startsWith("semantic_");
    if (semantic && space.axes?.y?.kind !== "semantic_contrast") throw new Error("Semantic frame scopes need a semantic_contrast space.");
    if (semantic && scope.articleIds !== undefined) throw new Error("Use article_ids for a curated frame; semantic scopes select numeric halves.");
    const legacy = normalizeLegacyPlan({ schemaVersion: 3, kind: "map_plan", title: plan.title, summary: plan.summary, coverage: plan.coverage,
      frame: { ...space, scope: semantic ? { kind: "current_frame" } : scope }, routes: entry.routes });
    shared = legacy;
    return { key, title: cleanText(entry.title, 80) || key, scope: semantic ? { kind: scope.kind } : legacy.frame.scope, routes: legacy.routes };
  });
  if (new Set(frames.map(({ key }) => key)).size !== frames.length) throw new Error("Frame keys must be unique.");
  return { schemaVersion: 4, kind: "map_plan", title: shared.title, summary: shared.summary, coverage: shared.coverage,
    space: { axes: shared.frame.axes, resolution: shared.frame.resolution, grouping: shared.frame.grouping }, frames };
}

export function toMultiFramePlan(raw) {
  const plan = normalizeMapPlan(raw);
  if (plan.frames) return plan;
  const { scope, ...space } = plan.frame;
  return normalizeMapPlan({ schemaVersion: 4, kind: "map_plan", title: plan.title, summary: plan.summary, coverage: plan.coverage,
    space, frames: [{ key: "main", title: plan.title, scope, routes: plan.routes }] });
}

export function validateMapPlan(raw) {
  return { valid: true, plan: normalizeMapPlan(raw), warnings: [] };
}

export function mapPlanRecipe(raw) {
  const plan = normalizeMapPlan(raw);
  const y = plan.frame.axes.y;
  const axis = y.kind === "none"
    ? { kind: "constant", value: 0 }
    : y.kind === "entity_contrast"
      ? { kind: "inferred_entity_contrast" }
      : { kind: y.kind };
  return {
    plan,
    parameters: {
      collisionRadiusPx: DENSITY_RADII[plan.frame.grouping.density],
      upperAnchor: y.upper,
      lowerAnchor: y.lower,
      upperArticleId: y.upperArticleId,
      lowerArticleId: y.lowerArticleId,
    },
    context: y.entities.length ? { entities: y.entities } : {},
    recipe: {
      scope: { kind: "current_view" },
      axes: { x: { kind: "published_time" }, y: axis },
      // Keep preset, manual Frame editing, and off-frame context in one
      // coordinate system. If a preset normalizes positions only within its
      // crop, reopening that finished map at the same camera zoom produces a
      // different collision topology from the full-corpus Frame canvas.
      grouping: { kind: "visual_collision", coordinateSpace: "corpus" },
      tracks: plan.routes.map((route) => ({
        key: route.key,
        label: route.label,
        select: route.select.kind === "semantic_positive"
          ? { kind: "semantic_sign", sign: "positive" }
          : route.select.kind === "semantic_negative"
            ? { kind: "semantic_sign", sign: "negative" }
            : route.select.kind === "mentions_entities"
              ? { kind: "mentions_entities", entities: route.select.entities }
              : route.select.kind === "article_ids"
                ? { kind: "article_ids", articleIds: route.select.articleIds }
                : { kind: "all" },
        order: { kind: "published_time", direction: route.strategy.direction },
        strategy: route.strategy,
      })),
    },
  };
}

const stringSchema = { type: "string", maxLength: 200 };
const stringArraySchema = { type: "array", items: stringSchema, maxItems: 8 };

export const AI_MAP_PLAN_RESPONSE_SCHEMA = Object.freeze({
  type: "object",
  properties: {
    keywords: { type: "array", items: { type: "string", maxLength: 80 }, minItems: 1, maxItems: 3 },
    plans: {
      type: "array",
      minItems: 1,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          title: { type: "string", maxLength: 80 },
          summary: { type: "string", maxLength: 240 },
          query: { type: "string", maxLength: 80 },
          articleIds: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 80 },
          resolutionZoom: { type: "number", minimum: 0.1, maximum: 12 },
          density: { type: "string", enum: ["compact", "balanced", "spacious"] },
          yAxis: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["none", "semantic_contrast", "entity_contrast"] },
              upper: stringSchema,
              lower: stringSchema,
              entities: { type: "array", items: { type: "string", maxLength: 120 }, maxItems: 2 },
            },
            required: ["kind", "upper", "lower", "entities"],
            additionalProperties: false,
          },
          routes: {
            type: "array",
            minItems: 1,
            maxItems: 4,
            items: {
              type: "object",
              properties: {
                key: { type: "string", maxLength: 64 },
                label: { type: "string", maxLength: 80 },
                selectKind: { type: "string", enum: ["all", "semantic_positive", "semantic_negative", "mentions_entities", "article_ids"] },
                entities: stringArraySchema,
                articleIds: { type: "array", items: { type: "string" }, maxItems: 80 },
                strategy: { type: "string", enum: [...ROUTE_STRATEGIES] },
                direction: { type: "string", enum: ["ascending", "descending"] },
                maxStops: { type: "integer", minimum: 0, maximum: 40 },
              },
              required: ["key", "label", "selectKind", "entities", "articleIds", "strategy", "direction", "maxStops"],
              additionalProperties: false,
            },
          },
        },
        required: ["title", "summary", "query", "articleIds", "resolutionZoom", "density", "yAxis", "routes"],
        additionalProperties: false,
      },
    },
  },
  required: ["keywords", "plans"],
  additionalProperties: false,
});

const planStringList = (maximum, itemMaximum = 200) => ({
  type: "array",
  items: { type: "string", maxLength: itemMaximum },
  maxItems: maximum,
  uniqueItems: true,
});

const yAxisProperties = {
  kind: { type: "string" },
  upper: { type: "string", maxLength: 200 },
  lower: { type: "string", maxLength: 200 },
  upperArticleId: { type: "string", maxLength: 500 },
  lowerArticleId: { type: "string", maxLength: 500 },
  entities: planStringList(2, 120),
};

const yAxisSchema = (kind, extra = {}) => ({
  type: "object",
  properties: { ...yAxisProperties, kind: { const: kind } },
  required: ["kind"],
  additionalProperties: false,
  ...extra,
});

const selectorSchema = (kind, extra = {}) => ({
  type: "object",
  properties: {
    kind: { const: kind },
    entities: planStringList(8, 120),
    articleIds: planStringList(200, 500),
  },
  required: ["kind"],
  additionalProperties: false,
  ...extra,
});

/** Machine-readable public contract. Runtime validation remains authoritative. */
const LEGACY_MAP_PLAN_JSON_SCHEMA = Object.freeze({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "MapPlanSpec",
  type: "object",
  properties: {
    schemaVersion: { const: MAP_PLAN_SCHEMA_VERSION },
    kind: { const: "map_plan" },
    title: { type: "string", maxLength: 80 },
    summary: { type: "string", maxLength: 240 },
    coverage: {
      type: "object",
      properties: {
        queries: { ...planStringList(MAP_CAPABILITIES.limits.maxQueries, 80), minItems: 1 },
        windowDays: { type: "integer", minimum: 1, maximum: 365 },
        maxArticles: { type: "integer", minimum: 2, maximum: MAP_CAPABILITIES.limits.maxArticles },
      },
      required: ["queries", "windowDays", "maxArticles"],
      additionalProperties: false,
    },
    frame: {
      type: "object",
      properties: {
        scope: {
          type: "object",
          properties: { kind: { enum: ["current_frame", "article_ids"] }, articleIds: { ...planStringList(200, 500), minItems: 1 } },
          allOf: [{ if: { properties: { kind: { const: "article_ids" } } }, then: { required: ["articleIds"] } }],
          required: ["kind"],
          additionalProperties: false,
        },
        resolution: {
          oneOf: [
            { type: "object", properties: { kind: { const: "current_frame" } }, required: ["kind"], additionalProperties: false },
            { type: "object", properties: { kind: { const: "adaptive" }, zoom: { type: "number", minimum: 0.1, maximum: 12 } }, required: ["kind"], additionalProperties: false },
            { type: "object", properties: { kind: { const: "fixed" }, zoom: { type: "number", minimum: 0.1, maximum: 12 } }, required: ["kind", "zoom"], additionalProperties: false },
          ],
        },
        axes: {
          type: "object",
          properties: {
            x: {
              type: "object",
              properties: {
                kind: { const: "published_time" },
                direction: { enum: [...DIRECTIONS] },
              },
              required: ["kind", "direction"],
              additionalProperties: false,
            },
            y: {
              oneOf: [
                yAxisSchema("none"),
                yAxisSchema("semantic_position"),
                yAxisSchema("semantic_contrast", {
                  anyOf: [
                    { required: ["upper"] },
                    { required: ["lower"] },
                    { required: ["upperArticleId"] },
                    { required: ["lowerArticleId"] },
                  ],
                }),
                yAxisSchema("entity_contrast"),
              ],
            },
          },
          required: ["x", "y"],
          additionalProperties: false,
        },
        grouping: {
          type: "object",
          properties: {
            kind: { const: "visual_collision" },
            density: { enum: [...DENSITIES] },
            preserveConnections: { type: "boolean" },
          },
          required: ["kind", "density", "preserveConnections"],
          additionalProperties: false,
        },
      },
      required: ["scope", "axes", "grouping"],
      additionalProperties: false,
    },
    routes: {
      type: "array",
      maxItems: MAP_CAPABILITIES.limits.maxRoutes,
      items: {
        type: "object",
        properties: {
          key: { type: "string", minLength: 1, maxLength: 64 },
          label: { type: "string", minLength: 1, maxLength: 80 },
          select: {
            oneOf: [
              selectorSchema("all"),
              selectorSchema("semantic_positive"),
              selectorSchema("semantic_negative"),
              selectorSchema("mentions_entities"),
              selectorSchema("article_ids", { required: ["kind", "articleIds"] }),
            ],
          },
          strategy: {
            type: "object",
            properties: {
              kind: { enum: [...ROUTE_STRATEGIES] },
              direction: { enum: [...DIRECTIONS] },
              maxStops: { type: "integer", minimum: 0, maximum: MAP_CAPABILITIES.limits.maxStopsPerRoute },
            },
            required: ["kind", "direction", "maxStops"],
            additionalProperties: false,
          },
        },
        required: ["key", "label", "select", "strategy"],
        additionalProperties: false,
      },
    },
  },
  required: ["schemaVersion", "kind", "title", "summary", "coverage", "frame", "routes"],
  additionalProperties: false,
});

const legacyProperties = LEGACY_MAP_PLAN_JSON_SCHEMA.properties;
const { scope: legacyScope, ...spaceProperties } = legacyProperties.frame.properties;
export const MAP_PLAN_JSON_SCHEMA = Object.freeze({
  $schema: "https://json-schema.org/draft/2020-12/schema", title: "MapPlanSpec", type: "object",
  properties: {
    schemaVersion: { const: 4 }, kind: { const: "map_plan" }, title: legacyProperties.title, summary: legacyProperties.summary, coverage: legacyProperties.coverage,
    space: { type: "object", properties: spaceProperties, required: ["axes", "resolution", "grouping"], additionalProperties: false },
    frames: { type: "array", minItems: 1, maxItems: 6, items: {
      type: "object", properties: {
        key: { type: "string", pattern: "^[a-z0-9_-]+$", maxLength: 64 }, title: legacyProperties.title,
        scope: { oneOf: [legacyScope, { type: "object", properties: { kind: { enum: ["semantic_positive", "semantic_negative"] } }, required: ["kind"], additionalProperties: false }] },
        routes: legacyProperties.routes,
      }, required: ["key", "title", "scope", "routes"], additionalProperties: false,
    } },
  }, required: ["schemaVersion", "kind", "title", "summary", "coverage", "space", "frames"], additionalProperties: false,
});

// The model uses a compact response shape; the same public validator compiles it.
const aiLegacy = structuredClone(AI_MAP_PLAN_RESPONSE_SCHEMA);
const aiProperties = aiLegacy.properties.plans.items.properties;
export const AI_MULTI_FRAME_RESPONSE_SCHEMA = {
  ...aiLegacy, properties: { ...aiLegacy.properties, plans: { ...aiLegacy.properties.plans, items: {
    type: "object", properties: {
      title: aiProperties.title, summary: aiProperties.summary, query: aiProperties.query,
      resolutionZoom: aiProperties.resolutionZoom, density: aiProperties.density, yAxis: aiProperties.yAxis,
      frames: { type: "array", minItems: 1, maxItems: 6, items: {
        type: "object", properties: {
          key: { type: "string" }, title: aiProperties.title,
          scopeKind: { type: "string", enum: ["article_ids", "semantic_positive", "semantic_negative"] },
          articleIds: { ...aiProperties.articleIds, minItems: 0 }, routes: aiProperties.routes,
        }, required: ["key", "title", "scopeKind", "articleIds", "routes"], additionalProperties: false,
      } },
    }, required: ["title", "summary", "query", "resolutionZoom", "density", "yAxis", "frames"], additionalProperties: false,
  } } },
};

export function aiPlanToMapPlan(entry) {
  if (entry?.frames) {
    const base = aiPlanToMapPlan({ ...entry, frames: undefined, articleIds: entry.frames.flatMap((frame) => frame.articleIds), routes: [] });
    return normalizeMapPlan({ schemaVersion: 4, kind: "map_plan", title: base.title, summary: base.summary, coverage: base.coverage,
      space: { axes: base.frame.axes, resolution: base.frame.resolution, grouping: base.frame.grouping },
      frames: entry.frames.map((frame) => ({ key: frame.key, title: frame.title, scope: frame.scopeKind === "article_ids"
        ? { kind: "article_ids", articleIds: frame.articleIds } : { kind: frame.scopeKind },
        routes: frame.routes.map(aiRoute) })),
    });
  }
  return normalizeMapPlan({
    schemaVersion: MAP_PLAN_SCHEMA_VERSION,
    kind: "map_plan",
    title: entry?.title,
    summary: entry?.summary,
    coverage: { queries: [entry?.query], windowDays: 30, maxArticles: 80 },
    frame: {
      scope: entry?.articleIds?.length ? { kind: "article_ids", articleIds: [...new Set(entry.articleIds)] } : { kind: "current_frame" },
      resolution: { kind: "adaptive", zoom: entry?.resolutionZoom },
      axes: {
        x: { kind: "published_time", direction: "ascending" },
        y: {
          kind: entry?.yAxis?.kind,
          upper: entry?.yAxis?.upper,
          lower: entry?.yAxis?.lower,
          entities: entry?.yAxis?.entities,
        },
      },
      grouping: { kind: "visual_collision", density: entry?.density, preserveConnections: true },
    },
    routes: (entry?.routes ?? []).map((route) => ({
      key: route.key,
      label: route.label,
      select: { kind: route.selectKind, entities: route.entities, articleIds: route.articleIds },
      strategy: { kind: route.strategy, direction: route.direction, maxStops: route.maxStops },
    })),
  });
}

function aiRoute(route) { return { key: route.key, label: route.label, select: { kind: route.selectKind, entities: route.entities, articleIds: route.articleIds }, strategy: { kind: route.strategy, direction: route.direction, maxStops: route.maxStops } }; }
