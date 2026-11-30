import { MAP_PLAN_SCHEMA_VERSION, normalizeMapPlan, toMultiFramePlan } from "./mapPlans.js";

const route = (key, label, select, strategy = "coverage_path", maxStops = 12) => ({
  key,
  label,
  select,
  strategy: { kind: strategy, direction: "ascending", maxStops },
});

const plan = ({ title, summary, query, y, routes }) => normalizeMapPlan({
  schemaVersion: MAP_PLAN_SCHEMA_VERSION,
  kind: "map_plan",
  title,
  summary,
  coverage: { queries: [query], windowDays: 30, maxArticles: 80 },
  frame: {
    scope: { kind: "current_frame" },
    axes: { x: { kind: "published_time", direction: "ascending" }, y },
    grouping: { kind: "visual_collision", density: "balanced", preserveConnections: true },
  },
  routes,
});

/**
 * Structural teaching examples for people and planning models. These are not
 * preset ids: every example is an ordinary MapPlanSpec assembled from public
 * capabilities and compiled by the same generic interpreter.
 */
const TEACHING_EXAMPLES = [
  {
    id: "event_timeline",
    name: "Event timeline",
    useWhen: "The reader explicitly asks when events happened or for their chronological sequence.",
    avoidWhen: "The question asks why, compares actors, or contrasts meanings.",
    question: "What happened during the Red Sea shipping crisis, in order?",
    plan: plan({
      title: "Red Sea shipping timeline",
      summary: "Follow the major developments in publication order.",
      query: "Red Sea shipping crisis",
      y: { kind: "none" },
      routes: [route("timeline", "Timeline", { kind: "all" }, "chronological", 16)],
    }),
  },
  {
    id: "viewpoint_divide",
    name: "Viewpoint divide",
    useWhen: "The question contrasts positions, interpretations, supporters, or critics.",
    avoidWhen: "There is no meaningful pair of semantic poles.",
    question: "How do supporters and critics frame nuclear energy differently?",
    plan: plan({
      title: "The nuclear energy divide",
      summary: "Compare supportive and critical framings as two parallel routes.",
      query: "nuclear energy supporters critics",
      y: { kind: "semantic_contrast", upper: "support for nuclear energy", lower: "opposition to nuclear energy" },
      routes: [
        route("support", "Support", { kind: "semantic_positive" }),
        route("criticism", "Criticism", { kind: "semantic_negative" }),
      ],
    }),
  },
  {
    id: "actor_rivalry",
    name: "Actor rivalry",
    useWhen: "Two named people or organisations compete, negotiate, or respond to one another.",
    avoidWhen: "The poles are ideas rather than identifiable actors.",
    question: "How are Elon Musk and Sam Altman competing over AI?",
    plan: plan({
      title: "Musk and Altman in AI",
      summary: "Place coverage between the two actors and follow each actor's route.",
      query: "Musk Altman AI rivalry",
      y: { kind: "entity_contrast", entities: ["Elon Musk", "Sam Altman"] },
      routes: [
        route("musk", "Elon Musk", { kind: "mentions_entities", entities: ["Elon Musk"] }),
        route("altman", "Sam Altman", { kind: "mentions_entities", entities: ["Sam Altman"] }),
      ],
    }),
  },
  {
    id: "causal_journey",
    name: "Causal journey",
    useWhen: "The reader asks why something changed, what drove it, or what followed.",
    avoidWhen: "The request is only for a date-by-date recap.",
    question: "What caused relations between publishers and AI companies to change?",
    plan: plan({
      title: "Why publisher and AI relations changed",
      summary: "Travel through the most explanatory coverage between cooperation and conflict.",
      query: "publishers AI copyright licensing",
      y: { kind: "semantic_contrast", upper: "licensing and cooperation", lower: "copyright conflict and resistance" },
      routes: [route("explanation", "Explanatory journey", { kind: "all" }, "coverage_path", 14)],
    }),
  },
  {
    id: "narrative_shift",
    name: "Narrative shift",
    useWhen: "The question asks how public framing moved from one interpretation to another.",
    avoidWhen: "The two meanings are stable camps that need separate routes.",
    question: "How has the remote-work debate shifted from productivity to return-to-office pressure?",
    plan: plan({
      title: "The remote-work narrative shift",
      summary: "Use one route to reveal movement between two frames over time.",
      query: "remote work return office productivity",
      y: { kind: "semantic_contrast", upper: "flexibility and productivity", lower: "return-to-office pressure" },
      routes: [route("shift", "Changing narrative", { kind: "all" }, "coverage_path", 16)],
    }),
  },
  {
    id: "stakeholder_tradeoffs",
    name: "Stakeholder trade-offs",
    useWhen: "The reader asks who benefits, who pays, or how gains and burdens are distributed.",
    avoidWhen: "The question names two actors whose direct interaction is the subject.",
    question: "Who benefits from AI data centres, and who bears the costs?",
    plan: plan({
      title: "AI data-centre gains and costs",
      summary: "Separate reported benefits from community and environmental burdens.",
      query: "AI data centers benefits community costs",
      y: { kind: "semantic_contrast", upper: "economic and infrastructure benefits", lower: "community and environmental costs" },
      routes: [
        route("benefits", "Benefits", { kind: "semantic_positive" }),
        route("costs", "Costs", { kind: "semantic_negative" }),
      ],
    }),
  },
];

export const MAP_PLAN_EXAMPLES = Object.freeze([
  ...TEACHING_EXAMPLES.map((example) => {
    const plan = toMultiFramePlan(example.plan);
    const routes = plan.frames[0].routes;
    if (routes.length > 1 && routes.every(({ select }) => ["semantic_positive", "semantic_negative"].includes(select.kind))) {
      plan.frames = routes.map((route) => ({ key: route.key, title: route.label, scope: { kind: route.select.kind }, routes: [{ ...route, select: { kind: "all", articleIds: [], entities: [] } }] }));
    }
    return { ...example, plan };
  }),
]);

export function mapPlanFewShotEntries() {
  return MAP_PLAN_EXAMPLES.map(({ id, question, plan: example }) => ({
    archetype: id,
    question,
    answer: {
      title: example.title,
      summary: example.summary,
      query: example.coverage.queries[0],
      resolutionZoom: 1.5,
      density: example.space.grouping.density,
      yAxis: {
        kind: example.space.axes.y.kind,
        upper: example.space.axes.y.upper,
        lower: example.space.axes.y.lower,
        entities: example.space.axes.y.entities,
      },
      frames: example.frames.map((frame) => ({
        key: frame.key, title: frame.title,
        scopeKind: frame.scope.kind === "current_frame" ? "article_ids" : frame.scope.kind,
        articleIds: frame.scope.kind.startsWith("semantic_") ? [] : ["evidence-id-1", "evidence-id-2"],
        routes: frame.routes.map((candidate) => ({
          key: candidate.key, label: candidate.label, selectKind: candidate.select.kind,
          entities: candidate.select.entities, articleIds: [], strategy: candidate.strategy.kind,
          direction: candidate.strategy.direction, maxStops: candidate.strategy.maxStops,
        })),
      })),
    },
  }));
}
