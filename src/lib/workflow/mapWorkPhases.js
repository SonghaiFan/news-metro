// What the map is doing while the reader waits, as a short checklist.
//
// Goal-gradient effect: a wait with a visible finish line is easier to sit
// through than a blank canvas. Every kind of map work is shown as a fixed,
// short list of phases with the current one marked, so the reader can see
// how much is left rather than guessing whether the page has died.
//
// Endowed progress effect: the first phase is always something the reader
// has already done (framed the stations, named the axis, chosen the
// stations to connect) and is shown ticked from the start. It is real work,
// not a decorative head start.

const stationWord = (count) => count === 1 ? "station" : "stations";

// Before a frame has been measured the station count is unknown; the number
// of stories the reader gathered is the honest figure to credit instead.
function framedLabel(stationCount, storyCount) {
  if (stationCount > 0) return `${stationCount} ${stationWord(stationCount)} framed`;
  if (storyCount > 0) return `${storyCount} ${storyCount === 1 ? "article" : "articles"} framed`;
  return "Stations framed";
}

const PLANS = {
  // A preset written for the reader's question is designed first, then
  // compiled like any other. The question they asked is the first phase,
  // already done, because it is their own work.
  generate: (count, stories, label) => ({
    title: label ? `Designing the ${label} map` : "Designing your map",
    phases: [
      "Your question read",
      "Choosing the frame and the routes",
      "Positioning stations on the meaning axis",
      "Drawing the map",
    ],
    generateIndex: 1,
    computeIndex: 2,
    drawIndex: 3,
  }),
  preset: (count, stories, label) => ({
    title: label ? `Building the ${label} map` : "Building the map",
    phases: [
      framedLabel(count, stories),
      "Positioning stations on the meaning axis",
      "Planning the route",
      "Drawing the map",
    ],
    computeIndex: 1,
    drawIndex: 3,
  }),
  frame: (count, stories) => ({
    title: "Fixing the stations",
    phases: [
      framedLabel(count, stories),
      "Positioning stations on the meaning axis",
      "Drawing the map",
    ],
    computeIndex: 1,
    drawIndex: 2,
  }),
  route: (count) => ({
    title: "Finding a route",
    phases: [
      `${count} ${stationWord(count)} ready`,
      "Finding the longest route through them",
      "Drawing the route",
    ],
    computeIndex: 1,
    drawIndex: 2,
  }),
  axis: (count) => ({
    title: "Applying the meaning axis",
    phases: [
      "Axis named",
      `Positioning ${count} ${stationWord(count)} between the poles`,
    ],
    computeIndex: 1,
    drawIndex: 1,
  }),
};

/**
 * @param {{ kind: keyof typeof PLANS, phase: "generate" | "compute" | "draw", stationCount?: number, storyCount?: number, label?: string } | null} work
 * @returns {{ title: string, stepLabel: string, steps: { label: string, state: "done" | "active" | "pending" }[] } | null}
 */
export function describeMapWork(work) {
  const plan = work && PLANS[work.kind]?.(
    Math.max(0, Number(work.stationCount) || 0),
    Math.max(0, Number(work.storyCount) || 0),
    work.label ?? null,
  );
  if (!plan) return null;
  const activeIndex = plan[`${work.phase}Index`] ?? plan.computeIndex;
  return {
    title: plan.title,
    stepLabel: `Step ${activeIndex + 1} of ${plan.phases.length}`,
    steps: plan.phases.map((label, index) => ({
      label,
      state: index < activeIndex ? "done" : index === activeIndex ? "active" : "pending",
    })),
  };
}
