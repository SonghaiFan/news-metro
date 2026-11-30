import {
  createArticleProjector,
  STATION_RADIUS_PX,
} from "./frameCoordinates.js";

export const FRAME_SCHEMA_VERSION = 1;

const collisionRadius = {
  collisionRadiusPx: { type: "number", minimum: 1, maximum: 64, default: STATION_RADIUS_PX },
};

const FRAME_TEMPLATES = [
  {
    schemaVersion: FRAME_SCHEMA_VERSION,
    id: "stations",
    version: 1,
    name: "Stations",
    description: "Every station positioned by publication time and semantic meaning, without routes.",
    parameters: collisionRadius,
    recipe: {
      scope: { kind: "current_view" },
      axes: { x: { kind: "published_time" }, y: { kind: "semantic_position" } },
      grouping: { kind: "visual_collision", coordinateSpace: "corpus" },
      tracks: [],
    },
  },
  {
    schemaVersion: FRAME_SCHEMA_VERSION,
    id: "semantic-frame",
    version: 1,
    name: "Custom meaning",
    description: "A custom semantic axis and frozen station topology without routes.",
    parameters: {
      ...collisionRadius,
      upperAnchor: { type: "string", maximumLength: 200, default: "positive" },
      lowerAnchor: { type: "string", maximumLength: 200, default: "negative" },
      upperArticleId: { type: "string", maximumLength: 500, default: "" },
      lowerArticleId: { type: "string", maximumLength: 500, default: "" },
    },
    recipe: {
      scope: { kind: "current_view" },
      axes: { x: { kind: "published_time" }, y: { kind: "semantic_contrast" } },
      grouping: { kind: "visual_collision", coordinateSpace: "corpus" },
      tracks: [],
    },
  },
];

const templateByRef = new Map(FRAME_TEMPLATES.map((template) => [
  `${template.id}@${template.version}`,
  template,
]));

function stableHash(value) {
  let hash = 0x811c9dc5;
  for (const character of String(value)) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function finiteNumber(value, label, { minimum = -Infinity, maximum = Infinity } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || number > maximum) {
    throw new Error(`${label} must be a number between ${minimum} and ${maximum}.`);
  }
  return number;
}

function resolveTemplate(reference) {
  const id = String(reference?.id ?? "").trim();
  const version = reference?.version ?? 1;
  const template = templateByRef.get(`${id}@${version}`);
  if (!template) throw new Error(`Unknown frame template ${id || "(missing)"}@${version}.`);
  return template;
}

function normalizeParameters(template, supplied = {}) {
  if (!supplied || typeof supplied !== "object" || Array.isArray(supplied)) {
    throw new Error("Frame template parameters must be an object.");
  }
  const definitions = template.parameters ?? {};
  const unknown = Object.keys(supplied).filter((name) => !definitions[name]);
  if (unknown.length) throw new Error(`Unknown frame template parameter: ${unknown[0]}.`);
  return Object.fromEntries(Object.entries(definitions).map(([name, definition]) => {
    const value = supplied[name] ?? definition.default;
    if (definition.type === "number") return [name, finiteNumber(value, name, definition)];
    if (definition.type === "string") {
      const text = String(value ?? "").trim();
      if (definition.maximumLength && text.length > definition.maximumLength) {
        throw new Error(`${name} must be at most ${definition.maximumLength} characters.`);
      }
      return [name, text];
    }
    throw new Error(`Unsupported parameter type for ${name}.`);
  }));
}

function normalizeArticles(articles) {
  if (!Array.isArray(articles) || !articles.length) {
    throw new Error("At least one article is required to compile a frame.");
  }
  const seen = new Set();
  return articles.map((article) => {
    const id = String(article?.id ?? "").trim();
    if (!id) throw new Error("Every frame article needs an id.");
    if (seen.has(id)) throw new Error(`Duplicate frame article id: ${id}.`);
    if (!Number.isFinite(Date.parse(article?.timestamp))) {
      throw new Error(`Article ${id} needs a valid timestamp.`);
    }
    seen.add(id);
    return {
      id,
      timestamp: article.timestamp,
      title: article.title,
      embeddingText: article.embeddingText,
      semanticY: article.semanticY,
    };
  });
}

function scopeArticles(articles, scopeArticleIds) {
  if (scopeArticleIds === undefined) return [...articles];
  if (!Array.isArray(scopeArticleIds) || !scopeArticleIds.length) {
    throw new Error("The current frame scope must contain at least one article id.");
  }
  const articleById = new Map(articles.map((article) => [article.id, article]));
  const seen = new Set();
  return scopeArticleIds.map((rawId) => {
    const id = String(rawId ?? "").trim();
    if (!id || seen.has(id)) throw new Error(`Invalid or duplicate frame scope article id: ${id || "(missing)"}.`);
    const article = articleById.get(id);
    if (!article) throw new Error(`Frame scope references unknown article ${id}.`);
    seen.add(id);
    return article;
  });
}

const entityStopWords = new Set([
  "a", "an", "and", "are", "as", "at", "for", "from", "how", "in", "is", "new", "of", "on", "the", "to", "what", "why", "with",
]);

function titleEntityCandidates(title) {
  const tokens = String(title ?? "").match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) ?? [];
  const proper = (token) => /^\p{Lu}/u.test(token) || (/^[\p{Lu}\p{N}]+$/u.test(token) && token.length > 1);
  const candidates = [];
  for (let start = 0; start < tokens.length; start += 1) {
    if (!proper(tokens[start])) continue;
    for (let length = 1; length <= 3 && start + length <= tokens.length; length += 1) {
      const words = tokens.slice(start, start + length);
      if (!words.every(proper)) break;
      if (words.every((word) => entityStopWords.has(word.toLowerCase()))) continue;
      if (length === 1 && (words[0].length < 3 || entityStopWords.has(words[0].toLowerCase()))) continue;
      candidates.push(words.join(" "));
    }
  }
  return candidates;
}

export function inferFrameEntities(articles) {
  const counts = new Map();
  articles.forEach((article) => {
    new Set(titleEntityCandidates(article?.title)).forEach((candidate) => {
      const key = candidate.toLocaleLowerCase();
      const current = counts.get(key) ?? { label: candidate, count: 0 };
      current.count += 1;
      if (candidate.length > current.label.length) current.label = candidate;
      counts.set(key, current);
    });
  });
  const maximumCommonCount = Math.max(2, Math.floor(articles.length * 0.7));
  const candidates = [...counts.values()].filter((candidate, _, all) => {
    if (candidate.label.includes(" ")) return true;
    const key = candidate.label.toLocaleLowerCase();
    return !all.some((other) =>
      other.label.includes(" ")
      && other.label.toLocaleLowerCase().split(/\s+/).includes(key)
      && other.count >= candidate.count * 0.25);
  });
  const ranked = candidates
    .filter(({ count }) => count <= maximumCommonCount)
    .sort((first, second) =>
      second.count - first.count
      || second.label.split(/\s+/).length - first.label.split(/\s+/).length
      || first.label.localeCompare(second.label)
    );
  const selected = [];
  for (const candidate of ranked) {
    const key = candidate.label.toLocaleLowerCase();
    if (selected.some((label) => {
      const selectedKey = label.toLocaleLowerCase();
      return selectedKey.includes(key) || key.includes(selectedKey);
    })) continue;
    selected.push(candidate.label);
    if (selected.length === 2) break;
  }
  if (selected.length < 2) {
    candidates
      .sort((first, second) => second.count - first.count || first.label.localeCompare(second.label))
      .forEach(({ label }) => {
        if (selected.length >= 2 || selected.includes(label)) return;
        selected.push(label);
      });
  }
  if (selected.length < 2) throw new Error("Two recurring title entities are required for this frame template.");
  return selected;
}

function collisionLayout(articles, resolutionZoom, collisionRadiusPx, coordinateArticles = articles) {
  const project = createArticleProjector(coordinateArticles);
  const nodes = articles.map((article) => ({
    article,
    position: project(article),
    timeMs: Date.parse(article.timestamp),
  })).sort((first, second) =>
    first.position.x - second.position.x
    || first.timeMs - second.timeMs
    || first.article.id.localeCompare(second.article.id)
  );
  const parents = nodes.map((_, index) => index);
  const find = (index) => parents[index] === index
    ? index
    : (parents[index] = find(parents[index]));
  const join = (first, second) => {
    const firstRoot = find(first);
    const secondRoot = find(second);
    if (firstRoot !== secondRoot) parents[secondRoot] = firstRoot;
  };
  const collisionDiameter = collisionRadiusPx * 2;
  for (let first = 0; first < nodes.length; first += 1) {
    for (let second = first + 1; second < nodes.length; second += 1) {
      const dx = (nodes[second].position.x - nodes[first].position.x) * resolutionZoom;
      if (dx > collisionDiameter) break;
      const dy = (nodes[second].position.y - nodes[first].position.y) * resolutionZoom;
      if (Math.hypot(dx, dy) <= collisionDiameter) join(first, second);
    }
  }
  const groups = new Map();
  nodes.forEach((node, index) => {
    const root = find(index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(node);
  });
  const stations = [...groups.values()].map((members) => {
    const articleIds = members.map(({ article }) => article.id).sort();
    return {
      id: `station-${stableHash(articleIds.join("\u0000"))}`,
      articleIds,
      position: {
        x: members.reduce((sum, member) => sum + member.position.x, 0) / members.length,
        y: members.reduce((sum, member) => sum + member.position.y, 0) / members.length,
      },
      semanticY: members.reduce((sum, member) => sum + member.position.semanticY, 0) / members.length,
      timeMs: members.reduce((sum, member) => sum + member.timeMs, 0) / members.length,
    };
  }).sort((first, second) => first.timeMs - second.timeMs || first.id.localeCompare(second.id));
  return {
    projections: nodes.map(({ article, position, timeMs }) => ({
      articleId: article.id,
      position,
      semanticY: position.semanticY,
      timeMs,
    })),
    stations,
  };
}

function restrictCollisionLayout(layout, scopedArticles) {
  const scopeIds = new Set(scopedArticles.map(({ id }) => id));
  const scopedProjections = layout.projections.filter(({ articleId }) => scopeIds.has(articleId));
  const projectionById = new Map(scopedProjections.map((projection) => [projection.articleId, projection]));
  const stations = layout.stations.flatMap((station) => {
    const articleIds = station.articleIds.filter((articleId) => scopeIds.has(articleId));
    if (!articleIds.length) return [];
    const members = articleIds.map((articleId) => projectionById.get(articleId)).filter(Boolean);
    return [{
      ...station,
      id: `station-${stableHash(articleIds.join("\u0000"))}`,
      articleIds,
      position: {
        x: members.reduce((sum, member) => sum + member.position.x, 0) / members.length,
        y: members.reduce((sum, member) => sum + member.position.y, 0) / members.length,
      },
      semanticY: members.reduce((sum, member) => sum + member.semanticY, 0) / members.length,
      timeMs: members.reduce((sum, member) => sum + member.timeMs, 0) / members.length,
    }];
  });
  return { projections: scopedProjections, stations };
}

function normalizeCamera(camera) {
  if (camera === undefined || camera === null) return null;
  const viewport = camera.viewport === undefined || camera.viewport === null
    ? null
    : {
      width: finiteNumber(camera.viewport.width, "camera.viewport.width", { minimum: 1, maximum: 10000 }),
      height: finiteNumber(camera.viewport.height, "camera.viewport.height", { minimum: 1, maximum: 10000 }),
    };
  return {
    center: {
      x: finiteNumber(camera?.center?.x, "camera.center.x"),
      y: finiteNumber(camera?.center?.y, "camera.center.y"),
    },
    zoom: finiteNumber(camera?.zoom, "camera.zoom", { minimum: 0.1, maximum: 12 }),
    ...(viewport ? { viewport } : {}),
  };
}

function compileConfiguredFrame({ articles, template, parameters, context }) {
  const recipe = template.recipe;
  const yRecipe = recipe.axes.y;
  let scopedArticles = scopeArticles(articles, context.scopeArticleIds);
  let layoutArticles = articles;
  const selectors = recipe.tracks.map(({ select }) => select ?? { kind: "all" });
  const needsEntities = ["inferred_entity_contrast", "entity_contrast"].includes(yRecipe.kind)
    || selectors.some((selector) => selector.kind === "mentions_entities");
  const suppliedEntities = Array.isArray(context.entities)
    ? context.entities.map((entity) => String(entity).trim()).filter(Boolean)
    : [];
  const entities = needsEntities
    ? (suppliedEntities.length === 2 ? suppliedEntities : inferFrameEntities(scopedArticles))
    : null;
  if (yRecipe.kind === "constant") {
    scopedArticles = scopedArticles.map((article) => ({ ...article, semanticY: yRecipe.value ?? 0 }));
    const scopedById = new Map(scopedArticles.map((article) => [article.id, article]));
    layoutArticles = articles.map((article) => scopedById.get(article.id) ?? article);
  }
  if (template.id === "semantic-frame") {
    if (!parameters.upperAnchor || !parameters.lowerAnchor) {
      throw new Error("A custom frame needs both semantic axis anchors.");
    }
    if (parameters.upperAnchor.localeCompare(parameters.lowerAnchor, undefined, { sensitivity: "base" }) === 0) {
      throw new Error("A custom frame needs two different semantic axis anchors.");
    }
  }
  const resolutionZoom = finiteNumber(
    context.resolutionZoom ?? context.camera?.zoom ?? 1,
    "resolutionZoom",
    { minimum: 0.1, maximum: 12 },
  );
  const fullLayout = collisionLayout(
    recipe.grouping.coordinateSpace === "corpus" ? layoutArticles : scopedArticles,
    resolutionZoom,
    parameters.collisionRadiusPx,
    recipe.grouping.coordinateSpace === "corpus" ? layoutArticles : scopedArticles,
  );
  // Collision grouping is a visual property of one canvas. Build one topology
  // across that canvas, then crop it to the committed scope. Grouping the
  // inside and outside subsets separately lets each subset invent different
  // station centres even though both are viewed through the same camera.
  const { projections, stations } = recipe.grouping.coordinateSpace === "corpus"
    ? restrictCollisionLayout(fullLayout, scopedArticles)
    : fullLayout;
  const articleById = new Map(scopedArticles.map((article) => [article.id, article]));
  const mentions = (station, entity) => station.articleIds.some((articleId) => {
    const article = articleById.get(articleId);
    return `${article?.title ?? ""} ${article?.embeddingText ?? ""}`
      .toLocaleLowerCase()
      .includes(entity.toLocaleLowerCase());
  });
  const selectedStations = (select = { kind: "all" }) => {
    if (select.kind === "all") return stations;
    if (select.kind === "semantic_sign") {
      return stations.filter(({ semanticY }) => select.sign === "negative" ? semanticY < 0 : semanticY >= 0);
    }
    if (select.kind === "article_ids") {
      const selected = new Set(select.articleIds ?? []);
      return stations.filter((station) => station.articleIds.some((articleId) => selected.has(articleId)));
    }
    if (select.kind === "mentions_entities") {
      const selectedEntities = (select.entities?.length ? select.entities : entities) ?? [];
      return stations.filter((station) => selectedEntities.some((entity) => entity && mentions(station, entity)));
    }
    throw new Error(`Unsupported frame route selector ${select.kind}.`);
  };
  const orderedStations = (selected, order = {}) => {
    const direction = order.direction === "descending" ? -1 : 1;
    return [...selected].sort((first, second) => direction * (first.timeMs - second.timeMs || first.id.localeCompare(second.id)));
  };
  const trackPlans = recipe.tracks.map((track) => {
    const label = track.label ?? track.key;
    let selected = orderedStations(selectedStations(track.select), track.order);
    const maxStops = track.strategy?.maxStops ?? 0;
    if (maxStops > 0 && track.strategy?.kind !== "coverage_path") selected = selected.slice(0, maxStops);
    return { ...track, label, stations: selected };
  }).filter(Boolean);
  const axes = {
    x: {
      kind: recipe.axes.x.kind,
      domain: [
        Math.min(...scopedArticles.map(({ timestamp }) => Date.parse(timestamp))),
        Math.max(...scopedArticles.map(({ timestamp }) => Date.parse(timestamp))),
      ],
    },
    y: yRecipe.kind === "constant"
      ? { kind: "constant", value: yRecipe.value ?? 0 }
      : yRecipe.kind === "semantic_position"
        ? { kind: "semantic_position", neutral: 0,
          ...(parameters.upperAnchor ? { upper: parameters.upperAnchor } : {}),
          ...(parameters.lowerAnchor ? { lower: parameters.lowerAnchor } : {}),
        }
        : {
          kind: ["inferred_entity_contrast", "entity_contrast"].includes(yRecipe.kind)
            ? "entity_contrast"
            : "semantic_contrast",
          upper: (entities?.[0] ?? parameters.upperAnchor) || null,
          lower: (entities?.[1] ?? parameters.lowerAnchor) || null,
          ...(parameters.upperArticleId ? { upperArticleId: parameters.upperArticleId } : {}),
          ...(parameters.lowerArticleId ? { lowerArticleId: parameters.lowerArticleId } : {}),
          neutral: 0,
        },
  };
  const corpusRevision = stableHash(articles
    .map(({ id, timestamp, embeddingText, semanticY }) => `${id}\u0000${timestamp}\u0000${embeddingText ?? ""}\u0000${semanticY ?? 0}`)
    .sort()
    .join("\u0001"));
  const scopeIds = scopedArticles.map(({ id }) => id).sort();
  const frameId = `frame-${stableHash([
    template.id,
    template.version,
    corpusRevision,
    scopeIds.join("\u0000"),
    resolutionZoom,
    parameters.collisionRadiusPx,
    JSON.stringify(axes),
    trackPlans.map(({ key, stations: selected }) => `${key}:${selected.map(({ id }) => id).join(",")}`).join("|"),
  ].join("\u0001"))}`;
  const tracks = trackPlans.map((plan) => ({
    id: `${frameId}:${plan.key}`,
    frameId,
    key: plan.key,
    label: plan.label,
    select: plan.select,
    order: plan.order ?? { kind: "published_time", direction: "ascending" },
    strategy: plan.strategy ?? { kind: "chronological", direction: plan.order?.direction ?? "ascending", maxStops: 0 },
    stationIds: plan.stations.map(({ id }) => id),
  }));
  return {
    schemaVersion: FRAME_SCHEMA_VERSION,
    kind: "frame",
    frame: {
      id: frameId,
      template: { id: template.id, version: template.version, name: template.name },
      corpus: {
        revision: corpusRevision,
        articleIds: articles.map(({ id }) => id).sort(),
      },
      scope: { kind: "article_ids", source: recipe.scope.kind, articleIds: scopeIds },
      axes,
      resolution: {
        kind: "visual_collision",
        zoom: resolutionZoom,
        bucket: Math.round(Math.log(resolutionZoom) / Math.log(1.12)),
        collisionRadiusPx: parameters.collisionRadiusPx,
      },
      projections,
      stations,
      tracks,
    },
    presentation: {
      camera: normalizeCamera(context.camera),
      labelOverrides: {},
      segmentControls: {},
    },
    provenance: {
      compilerVersion: 1,
      template: { id: template.id, version: template.version, name: template.name },
      parameters,
      ...(entities ? { entityExtraction: { kind: "title_frequency_v1", entities } } : {}),
    },
  };
}

export function validateFrameDocument(document) {
  if (document?.schemaVersion !== FRAME_SCHEMA_VERSION || document?.kind !== "frame") {
    throw new Error(`FrameDocument must use schema version ${FRAME_SCHEMA_VERSION}.`);
  }
  const frame = document.frame;
  if (!frame?.id || !Array.isArray(frame.projections) || !Array.isArray(frame.stations) || !Array.isArray(frame.tracks)) {
    throw new Error("FrameDocument needs an id, stations, and route definitions.");
  }
  if (!frame.axes?.x?.kind || !frame.axes?.y?.kind || !frame.resolution?.kind) {
    throw new Error("FrameDocument needs x/y axes and a resolution strategy.");
  }
  const scopeArticleIds = frame.scope?.articleIds;
  if (!Array.isArray(scopeArticleIds) || !scopeArticleIds.length) {
    throw new Error("FrameDocument needs a non-empty article scope.");
  }
  const scopeIds = new Set(scopeArticleIds);
  if (scopeIds.size !== scopeArticleIds.length) throw new Error("Frame scope article ids must be unique.");
  const projectedIds = new Set(frame.projections.map(({ articleId }) => articleId));
  if (projectedIds.size !== frame.projections.length
    || projectedIds.size !== scopeIds.size
    || [...projectedIds].some((id) => !scopeIds.has(id))) {
    throw new Error("Every scoped article must have exactly one frame projection.");
  }
  const stationIds = new Set();
  const trackIds = new Set();
  const representedArticleIds = new Set();
  frame.stations.forEach((station) => {
    if (!station?.id || stationIds.has(station.id)) throw new Error(`Duplicate or missing station id ${station?.id ?? "(missing)"}.`);
    stationIds.add(station.id);
    if (!Array.isArray(station.articleIds) || !station.articleIds.length) throw new Error(`Station ${station.id} has no articles.`);
    station.articleIds.forEach((articleId) => {
      if (!scopeIds.has(articleId)) throw new Error(`Station ${station.id} references article ${articleId} outside its frame scope.`);
      if (representedArticleIds.has(articleId)) throw new Error(`Article ${articleId} appears in more than one station.`);
      representedArticleIds.add(articleId);
    });
  });
  if (representedArticleIds.size !== scopeIds.size) throw new Error("Every scoped article must appear in exactly one station.");
  frame.tracks.forEach((track) => {
    if (!track?.id || trackIds.has(track.id)) throw new Error(`Duplicate or missing route id ${track?.id ?? "(missing)"}.`);
    trackIds.add(track.id);
    if (track?.frameId !== frame.id) throw new Error(`Route ${track?.id ?? "(missing)"} belongs to the wrong frame.`);
    if (!Array.isArray(track.stationIds) || track.stationIds.some((id) => !stationIds.has(id))) {
      throw new Error(`Route ${track.id} references a station outside its frame.`);
    }
  });
  return document;
}

export function compileFrameTemplate(request) {
  const template = resolveTemplate(request?.template);
  const articles = normalizeArticles(request?.articles);
  const parameters = normalizeParameters(template, request?.parameters);
  const context = request?.context ?? {};
  if (!context || typeof context !== "object" || Array.isArray(context)) {
    throw new Error("Frame compilation context must be an object.");
  }
  return validateFrameDocument(compileConfiguredFrame({ articles, template, parameters, context }));
}

/**
 * Compile a capability-composed recipe without registering another template.
 * Presets and AI plans use this entry point; FrameDocument remains the stable
 * renderer contract while the public planning API can evolve independently.
 */
export function compileFrameRecipe({ articles: rawArticles, recipe, parameters = {}, context = {}, identity = {} }) {
  const articles = normalizeArticles(rawArticles);
  if (!recipe?.axes?.x?.kind || !recipe?.axes?.y?.kind || recipe?.grouping?.kind !== "visual_collision" || !Array.isArray(recipe?.tracks)) {
    throw new Error("A frame recipe needs axes, visual-collision grouping, and routes.");
  }
  const collisionRadiusPx = finiteNumber(
    parameters.collisionRadiusPx ?? STATION_RADIUS_PX,
    "collisionRadiusPx",
    { minimum: 1, maximum: 64 },
  );
  if (!context || typeof context !== "object" || Array.isArray(context)) {
    throw new Error("Frame compilation context must be an object.");
  }
  const template = {
    id: String(identity.id ?? "map-plan"),
    version: Number(identity.version ?? 2),
    name: String(identity.name ?? "Map plan"),
    recipe,
  };
  return validateFrameDocument(compileConfiguredFrame({
    articles,
    template,
    parameters: {
      collisionRadiusPx,
      upperAnchor: String(parameters.upperAnchor ?? "").trim(),
      lowerAnchor: String(parameters.lowerAnchor ?? "").trim(),
      upperArticleId: String(parameters.upperArticleId ?? "").trim(),
      lowerArticleId: String(parameters.lowerArticleId ?? "").trim(),
    },
    context,
  }));
}
