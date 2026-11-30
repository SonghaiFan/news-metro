// Which step can be reached from where, and how each step describes itself,
// for the two paths through the journey: the custom path (Read → Frame →
// Connect → Explore) and the preset path (Read → Explore, with Frame and
// Connect done by the preset and open for customising afterwards).
//
// Occam's razor: one table decides access and wording for every step, so
// the header, the panels and the dock cannot drift into three stories.
//
// Nielsen (match with the real world, consistency): a step the preset did
// for the reader says so. Returning to Frame is the same crop interaction as
// the first visit; only a real change makes later work need reconciliation.

const routeWord = (count) => count === 1 ? "route" : "routes";
const stationWord = (count) => count === 1 ? "station" : "stations";

export const STAGE_LABELS = Object.freeze({
  read: "Read",
  frame: "Context",
  connect: "Connect",
  explore: "Explore",
  present: "Present",
});

/** Reason a step cannot be opened right now, or null when it can. */
export function stageAccess({ stage, coverageGate = null, frameLocked = false, frameDirty = false, trackCount = 0 }) {
  if (stage === "read") return null;
  // The coverage gate stops a reader leaving Read before there is a map. Once
  // a map exists it has done its job: a question-led plan builds the map at
  // once and the remaining stories keep loading behind it.
  if (coverageGate && !frameLocked && !frameDirty && !trackCount) return coverageGate;
  if (stage === "frame") return null;
  if (stage === "connect") {
    if (frameLocked || frameDirty) return null;
    return "Define the context first.";
  }
  if (frameDirty) return "Lock the changed context before connecting.";
  if (!frameLocked) return "Define the context first.";
  if (!trackCount) return "Create at least one route first.";
  return null;
}

/** Short line under the step name in the header. */
export function stageDescription({
  stage,
  preset = null,
  storyCount = 0,
  coverageLabel = null,
  stationCount = 0,
  trackCount = 0,
  frameLocked = false,
}) {
  if (stage === "read") {
    return coverageLabel ?? (storyCount ? `${storyCount} articles` : "Gather articles");
  }
  if (stage === "frame") {
    if (!frameLocked) return "Choose stations";
    const count = `${stationCount} ${stationWord(stationCount)}`;
    return preset ? `By ${preset} preset · ${count}` : count;
  }
  if (stage === "connect") {
    if (!trackCount) return "Plan routes";
    const count = `${trackCount} ${routeWord(trackCount)}`;
    return preset ? `By ${preset} preset · ${count}` : count;
  }
  if (stage === "explore") return "Explore and adjust the map";
  return "Prepare the share card";
}

/** Tooltip on the header step: what clicking it will do. */
export function stageActionTitle({ stage, preset = null, frameLocked = false, trackCount = 0 }) {
  if (stage === "frame" && frameLocked) {
    return preset ? "Edit the preset context" : "Edit the context";
  }
  if (stage === "connect" && trackCount) {
    return preset ? "Review or edit the preset routes" : "Review or edit the routes";
  }
  return `Go to ${STAGE_LABELS[stage] ?? stage}`;
}

/** Kicker above a stage panel: the step's name, and whether it is optional.
 *  It no longer counts "Step N of 4" — the header stopped numbering the steps,
 *  and a panel that says where you are does not also need to say how far. */
export function stageKicker(stage, { preset = null } = {}) {
  const label = STAGE_LABELS[stage] ?? stage;
  if (preset && (stage === "frame" || stage === "connect")) return `${label} · optional`;
  return label;
}
