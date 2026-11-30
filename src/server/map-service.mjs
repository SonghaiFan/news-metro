import { editMapScope } from "../domain/editMapScope.js";
import { availableMapCapabilities, searchArticles, loadArticleContent, gatherCoverage, compileArticleMapPlan, editMapContext, generateFrameRoutes, validateArticleMapPlan } from "./news-api.mjs";
import { suggestMapPlans } from "./plan-suggestions.mjs";
import { MAP_PLAN_JSON_SCHEMA } from "../domain/mapPlans.js";

/** Headless orchestration. HTTP and MCP are adapters around these operations. */
export async function generateNewsMap(body, { gather = gatherCoverage, suggest = suggestMapPlans } = {}) {
  const keywords = String(body?.keywords ?? "").trim();
  if (!keywords || keywords.length > 80) throw new Error("Supply keywords of 1 to 80 characters.");
  const coverage = { queries: [keywords], windowDays: body.windowDays ?? 30, maxArticles: body.maxArticles ?? 24 };
  const gathered = await gather({ coverage });
  const result = await suggest({ keywords, coverage, articles: gathered.articles });
  return { keywords, coverage: { ...gathered, articles: result.coverageResult?.articles ?? gathered.articles }, curation: result.curation, grounding: result.grounding,
    options: result.plans.map(({ key, plan, preview, document }) => ({ key, plan, preview, document })) };
}

const object = { type: "object", additionalProperties: true };
const articleList = { type: "array", minItems: 1, maxItems: 80, items: object };
const input = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const keywords = { type: "string", minLength: 1, maxLength: 80 };
const windowDays = { type: "integer", minimum: 1, maximum: 365 };
const maxArticles = { type: "integer", minimum: 2, maximum: 80 };
const definitions = [
  ["news_capabilities", "Discover map ontology, route finders, public schema and executable examples.", input({}), availableMapCapabilities],
  ["news_search", "Search keywords supplied by the user. Returns article previews; fetch bodies before suggesting schemas.", input({ query: keywords, windowDays, maxArticles }, ["query"]), searchArticles],
  ["news_fetch", "Fetch the readable body of a news article returned by search.", input({ article: object }, ["article"]), loadArticleContent],
  ["news_gather", "Search and fetch coverage, with bounded concurrency and failure reporting.", input({ coverage: MAP_PLAN_JSON_SCHEMA.properties.coverage }, ["coverage"]), gatherCoverage],
  ["news_suggest_schemas", "Read fully loaded evidence and propose validated multi-frame map schemas. Does not replace the user's keywords.", input({ keywords, articles: articleList, coverage: MAP_PLAN_JSON_SCHEMA.properties.coverage }, ["keywords", "articles"]), suggestMapPlans],
  ["news_validate_schema", "Validate a map schema without generating a graph.", input({ plan: MAP_PLAN_JSON_SCHEMA }, ["plan"]), validateArticleMapPlan],
  ["news_compile_map", "Compile a human or AI schema into a graph with frame-owned stations and routes.", input({ plan: MAP_PLAN_JSON_SCHEMA, articles: articleList, context: object }, ["plan", "articles"]), compileArticleMapPlan],
  ["news_generate_routes", "Run registered route finders on frozen stations. For multi-frame maps supply the owning frameKey.", input({ document: object, articles: articleList, frameKey: { type: "string" }, append: { type: "boolean" }, replaceKey: { type: "string" }, routes: MAP_PLAN_JSON_SCHEMA.properties.frames.items.properties.routes }, ["document", "articles", "routes"]), generateFrameRoutes],
  ["news_edit_context", "Edit shared context resolution or semantic Y. Keeps stored scope membership; only semantic changes remap articles.", input({ document: object, articles: articleList, resolutionZoom: { type: "number", minimum: 0.1, maximum: 12 }, semantic: MAP_PLAN_JSON_SCHEMA.properties.space.properties.axes.properties.y }, ["document", "articles"]), editMapContext],
  ["news_edit_scope", "Create, rename, reshape or delete a scope. Use create: true with title and articleIds to add; title alone to rename; remove: true to delete it and its routes. Keep at least one scope. Other scopes stay unchanged.", input({ document: object, frameKey: { type: "string" }, create: { type: "boolean" }, remove: { type: "boolean" }, title: { type: "string", minLength: 1, maxLength: 80 }, articleIds: { type: "array", items: { type: "string" }, minItems: 1 } }, ["document", "frameKey"]), editMapScope],
  ["news_generate_map", "Headless keywords-to-graph workflow: fetch evidence, suggest schemas, return validated map options. Uses the configured OpenAI key.", input({ keywords, windowDays, maxArticles }, ["keywords"]), generateNewsMap],
];
export const NEWS_MAP_TOOLS = definitions.map(([name, description, inputSchema]) => ({ name, description, inputSchema,
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true } }));
const operations = new Map(definitions.map(([name, , , run]) => [name, run]));
export async function callNewsMapTool(name, args = {}) {
  const operation = operations.get(name);
  if (!operation) throw new Error(`Unknown news map tool: ${name}`);
  return operation(args);
}
