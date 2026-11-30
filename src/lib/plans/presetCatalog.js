import { normalizeMapPlan, planSpace, planRoutes } from "@/domain/mapPlans.js";

// Every way a map can be planned, in one shape.
//
// Presets are data, not branches. A preset may be built in, saved, or
// generated for the question this reader asked; the flow only ever sees a
// normalised definition, so adding presets — or generating one at runtime —
// changes this catalogue and nothing else.
//
// Occam's razor: one description of a preset drives the dialog, the header
// wording, the progress card and the re-run after the frame is customised.
//
// Error prevention: every generated definition is validated against the same
// MapPlan contract the server compiles before it is ever dispatched.

export const PRESET_ORIGIN = Object.freeze({
  generated: "generated",
});

export function normalizePreset(entry) {
  if (!entry?.key || !entry?.plan) return null;
  const origin = PRESET_ORIGIN.generated;
  try {
    const plan = normalizeMapPlan(entry.plan);
    return {
      key: String(entry.key),
      name: String(entry.name ?? entry.key),
      summary: String(entry.summary ?? entry.shortDescription ?? ""),
      origin,
      question: origin === PRESET_ORIGIN.generated && entry.question
        ? String(entry.question)
        : null,
      // A generated plan also records the question it was made for.
      keywords: entry.keywords ? String(entry.keywords) : null,
      plan,
      document: entry.document ?? null,
      preview: entry.preview ?? null,
    };
  } catch {
    return null;
  }
}

/** Where a preset came from, for a badge beside its name. */
export function presetProvenance(preset) {
  if (!preset) return "";
  return preset.question ? `Made for “${preset.question}”` : "Based on this coverage";
}

/**
 * Reason this preset cannot be compiled, or null when it can.
 * Written for a reader, because a generated preset can fail for reasons the
 * reader did not choose.
 */
export function presetProblem(preset) {
  if (!preset) return "This preset is missing its definition.";
  try {
    normalizeMapPlan(preset.plan);
    return null;
  } catch (error) {
    return `This map plan cannot be built: ${error.message}`;
  }
}

const COUNT_WORD = ["No", "One", "Two", "Three", "Four", "Five"];

// What a route gathers, in the reader's words rather than the contract's.
function routeReach(route) {
  const kind = route?.select?.kind;
  if (kind === "all") return "every station";
  if (kind === "semantic_positive") return "the stations above the axis";
  if (kind === "semantic_negative") return "the stations below the axis";
  if (kind === "mentions_entities") return "the stations that mention them";
  return "the stations it selects";
}

/**
 * What makes this plan different from the others, read off the plan itself.
 *
 * The plans are not ranked — each one lays the same coverage out a different
 * way — so naming the difference is what lets a reader choose. Both facts are
 * derived from the MapPlan the plan actually compiles, rather than written a
 * second time in prose that can drift away from it.
 */
export function presetTraits(preset) {
  const axis = preset?.plan ? planSpace(preset.plan).axes.y : null;
  const routes = preset?.plan ? planRoutes(preset.plan) : [];
  const axisLabel = axis?.kind === "semantic_contrast" && axis.upper && axis.lower
    ? `Up and down: ${axis.upper} \u2194 ${axis.lower}`
    : axis?.kind === "entity_contrast"
      ? "Up and down: the two people or organisations named most"
      : "Up and down: flattened, so time alone orders the map";
  const routeLabel = routes.length === 1
    ? `One route through ${routeReach(routes[0])}`
    : routes.length
      ? `${COUNT_WORD[routes.length] ?? routes.length} routes, one each: ${routes.map((route) => route.label ?? route.key).join(" / ")}`
      : "No routes";
  return { axis: axisLabel, routes: routeLabel };
}

/** Does this preset use a named meaning axis? */
export function presetAcceptsAnchors(preset) {
  return Boolean(preset?.plan && planSpace(preset.plan).axes.y.kind === "semantic_contrast");
}

/**
 * The same preset with edited meaning-axis anchors. The plan is rebuilt with
 * the reader's wording so its route definitions survive the edit.
 */
export function presetWithParameters(preset, extra) {
  if (!preset || planSpace(preset.plan).axes.y.kind !== "semantic_contrast") return preset;
  const upper = String(extra?.upperAnchor ?? "").trim();
  const lower = String(extra?.lowerAnchor ?? "").trim();
  if (!upper && !lower) return preset;
  return {
    ...preset,
    document: null,
    plan: normalizeMapPlan({
      ...preset.plan,
      [preset.plan.space ? "space" : "frame"]: {
        ...planSpace(preset.plan), axes: { ...planSpace(preset.plan).axes,
          y: { ...planSpace(preset.plan).axes.y, ...(upper ? { upper } : {}), ...(lower ? { lower } : {}) } },
      },
    }),
  };
}

/**
 * The presets on offer, grouped for display.
 *
 * The built-in plans are not ranked against each other: Timeline, Viewpoints
 * and Key players lay the same coverage out in different ways, and which one
 * is right depends on the question, not on a default. Only a plan written for
 * the reader's own question is singled out, and it is singled out by saying
 * where it came from rather than by calling it best.
 */
export function presetCatalog({ generated = [] } = {}) {
  const usable = (entries) => entries
    .map(normalizePreset)
    .filter((preset) => preset && !presetProblem(preset));
  const generatedPresets = usable(generated.map((entry) => ({ ...entry, origin: PRESET_ORIGIN.generated })));
  const groups = [
    generatedPresets.length && {
      id: "generated",
      title: "Based on this coverage",
      note: "Grounded in the loaded articles. Open it, then customise the frame or the routes.",
      presets: generatedPresets,
    },
  ].filter(Boolean);
  return { groups, all: generatedPresets };
}
