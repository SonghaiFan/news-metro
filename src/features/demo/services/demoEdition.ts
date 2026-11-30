import type { Article } from "@/domain/articles";
import type { MapPreviewDocument } from "@/features/map/types/mapPreview";
import { compileArticleMapPlan } from "@/server/news-api.mjs";

interface DemoRoute {
  key: string;
  label: string;
  select: { kind: "all"; entities: string[]; articleIds: string[] };
  strategy: {
    kind: "chronological";
    direction: "ascending";
    maxStops: number;
  };
}

interface DemoMapPlan {
  schemaVersion: 4;
  kind: "map_plan";
  title: string;
  summary: string;
  coverage: { queries: string[]; windowDays: number; maxArticles: number };
  space: {
    axes: {
      x: { kind: "published_time"; direction: "ascending" };
      y: { kind: "none" | "semantic_position" };
    };
    resolution: { kind: "adaptive" | "fixed"; zoom: number };
    grouping: {
      kind: "visual_collision";
      density: "balanced";
      preserveConnections: true;
    };
  };
  frames: Array<{
    key: string;
    title: string;
    scope: { kind: "article_ids"; articleIds: string[] };
    routes: DemoRoute[];
  }>;
}

interface DemoPreset {
  key: string;
  name: string;
  summary: string;
  question: string;
  keywords: string;
  plan: DemoMapPlan;
  document: MapPreviewDocument | null;
}

export interface DemoEdition {
  query: string;
  windowDays: number;
  maxArticles: number;
  window: { from: string; to: string };
  articles: Article[];
  presets: DemoPreset[];
}

const DEMO_QUERY = "Melbourne clean-energy transition (demo)";
const DEMO_ARTICLE_IDS = Array.from({ length: 10 }, (_, index) => `demo-energy-${index + 1}`);

const article = (
  index: number,
  title: string,
  publisher: string,
  timestamp: string,
  semanticY: number,
  content: string,
): Article => ({
  id: DEMO_ARTICLE_IDS[index],
  title,
  publisher,
  timestamp,
  semanticY,
  content_status: "ok",
  content_md: content,
  text: content,
  embeddingText: `${title}. ${content}`,
});

const ARTICLES: Article[] = [
  article(0, "State opens first neighbourhood battery round", "Demo City Desk", "2026-08-12T00:00:00.000Z", 0.62,
    "The fictional program funds shared batteries in six Melbourne suburbs. Councils say local storage could lower evening peaks and help renters benefit from rooftop solar nearby."),
  article(1, "Grid operator warns of a slow transmission build", "Demo Energy Review", "2026-08-15T00:00:00.000Z", -0.71,
    "A fictional grid update says planning delays could hold back new renewable projects. Engineers want earlier community consultation and clearer routes for proposed transmission lines."),
  article(2, "Factory signs long-term renewable power agreement", "Demo Business Wire", "2026-08-18T00:00:00.000Z", 0.48,
    "A western-suburbs manufacturer will buy electricity from a regional wind farm under a fictional ten-year agreement. The company expects steadier energy costs and lower operational emissions."),
  article(3, "Residents seek stronger guarantees for new power corridor", "Demo Local Voice", "2026-08-21T00:00:00.000Z", -0.84,
    "Landholders along a proposed fictional transmission corridor want independent valuation and habitat protections. They support cleaner power but argue that project benefits and burdens must be shared fairly."),
  article(4, "Apartment solar trial expands after winter results", "Demo Housing Journal", "2026-08-24T00:00:00.000Z", 0.75,
    "A fictional apartment trial shared rooftop solar across individual meters. Organisers report lower bills for participating households and plan to test the model in older buildings."),
  article(5, "Council pauses charger rollout over street design", "Demo Transport News", "2026-08-27T00:00:00.000Z", -0.42,
    "A council paused three fictional curbside charging sites after accessibility reviews. Revised designs will protect footpath width while retaining charging access for drivers without garages."),
  article(6, "University team maps jobs created by retrofit demand", "Demo Research Daily", "2026-08-30T00:00:00.000Z", 0.55,
    "A fictional study finds growing demand for electricians, energy assessors and insulation installers. Researchers say training capacity will determine how quickly homes can be upgraded."),
  article(7, "Low-income households face retrofit finance gap", "Demo Social Policy", "2026-09-01T00:00:00.000Z", -0.66,
    "Community groups say fictional rebate programs still require unaffordable upfront spending. They propose no-interest finance and minimum standards for rental properties."),
  article(8, "Heat-pump cooperative reports lower winter bills", "Demo Climate Desk", "2026-09-03T00:00:00.000Z", 0.69,
    "Members of a fictional buying cooperative received bulk pricing for efficient electric heating. Early bill comparisons vary by home, insulation and previous gas use."),
  article(9, "Network tariff trial shifts demand out of evening peak", "Demo Markets Brief", "2026-09-05T00:00:00.000Z", 0.18,
    "A fictional tariff trial rewarded households for moving appliance use away from the evening peak. Consumer advocates want simpler notices before any broader rollout."),
];

const route = (key: string, label: string): DemoRoute => ({
  key,
  label,
  select: { kind: "all", entities: [], articleIds: [] },
  strategy: { kind: "chronological", direction: "ascending", maxStops: 10 },
});

const sharedPlan = {
  schemaVersion: 4 as const,
  kind: "map_plan" as const,
  coverage: { queries: [DEMO_QUERY], windowDays: 30, maxArticles: ARTICLES.length },
  space: {
    axes: {
      x: { kind: "published_time" as const, direction: "ascending" as const },
      y: { kind: "semantic_position" as const, upper: "Progress and momentum", lower: "Constraints and access barriers" },
    },
    resolution: { kind: "adaptive" as const, zoom: 1.5 },
    grouping: {
      kind: "visual_collision" as const,
      density: "balanced" as const,
      preserveConnections: true as const,
    },
  },
};

const momentumIds = DEMO_ARTICLE_IDS.filter((_, index) => (ARTICLES[index].semanticY ?? 0) >= 0);
const constraintIds = DEMO_ARTICLE_IDS.filter((_, index) => (ARTICLES[index].semanticY ?? 0) < 0);

const PRESETS: DemoPreset[] = [
  {
    key: "demo-momentum-and-constraints",
    name: "Momentum and constraints",
    summary: "Compare reported progress with infrastructure and access constraints.",
    question: "Where is the transition advancing, and what is holding it back?",
    keywords: DEMO_QUERY,
    document: null,
    plan: {
      ...sharedPlan,
      title: "Momentum and constraints",
      summary: "Two scopes separate progress from constraints while keeping one shared time and meaning space.",
      frames: [
        { key: "momentum", title: "Momentum", scope: { kind: "article_ids", articleIds: momentumIds }, routes: [route("progress", "Progress over time")] },
        { key: "constraints", title: "Constraints", scope: { kind: "article_ids", articleIds: constraintIds }, routes: [route("barriers", "Constraints over time")] },
      ],
    },
  },
  {
    key: "demo-chronology",
    name: "Thirty-day timeline",
    summary: "Read every development as one chronological journey.",
    question: "How did the clean-energy story develop over the month?",
    keywords: DEMO_QUERY,
    document: null,
    plan: {
      ...sharedPlan,
      title: "Thirty-day timeline",
      summary: "A single scope arranges the complete demo edition by publication time.",
      space: {
        ...sharedPlan.space,
        axes: { ...sharedPlan.space.axes, y: { kind: "none" } },
      },
      frames: [
        { key: "timeline", title: "All developments", scope: { kind: "article_ids", articleIds: DEMO_ARTICLE_IDS }, routes: [route("timeline", "Timeline")] },
      ],
    },
  },
];

export const DEMO_EDITION: DemoEdition = Object.freeze({
  query: DEMO_QUERY,
  windowDays: 30,
  maxArticles: ARTICLES.length,
  window: { from: "2026-08-07T00:00:00.000Z", to: "2026-09-06T23:59:59.999Z" },
  articles: ARTICLES,
  presets: PRESETS,
});

let preparedEdition: Promise<DemoEdition> | null = null;

/** Compiles fixtures through the production map pipeline so Read shows exact topology. */
export function prepareDemoEdition(): Promise<DemoEdition> {
  preparedEdition ??= Promise.all(DEMO_EDITION.presets.map(async (preset) => ({
    ...preset,
    document: await compileArticleMapPlan({
      articles: DEMO_EDITION.articles,
      plan: preset.plan,
    }),
  }))).then((presets) => ({ ...DEMO_EDITION, presets }));
  return preparedEdition;
}
