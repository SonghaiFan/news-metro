// Where the map tells the user what to do next.
//
// Selective attention: while someone is zooming the map or clicking stations,
// their gaze is inside the canvas, so guidance printed in the side panel or the
// app header is not read at all. These strings render on the canvas itself, at
// the place and the moment the action happens.
//
// Banner blindness: a strip that always says the same thing stops being read
// within a session. Every cue below is state-driven and returns null the moment
// it has nothing new to say, so the one that does appear still carries news.

const stopWord = (count) => count === 1 ? "stop" : "stops";
const routeWord = (count) => count === 1 ? "route" : "routes";

export const MINIMUM_FRAME_STATIONS = 2;

export function canvasActionCue({
  surface = null,
  drawing = false,
  draftCount = 0,
  visibleStationCount = 0,
  hasSelection = false,
  problem = "",
} = {}) {
  if (problem) return { tone: "alert", text: problem };

  if (drawing) {
    if (!draftCount) {
      return { tone: "step", text: "Click a station to start the route." };
    }
    if (draftCount < 2) {
      return {
        tone: "step",
        text: `${draftCount} ${stopWord(draftCount)}. Click the next station in travel order.`,
      };
    }
    return {
      tone: "ready",
      text: `${draftCount} ${stopWord(draftCount)}. Press Enter to create the route, Backspace to undo.`,
    };
  }

  // Framing only needs a cue when the crop cannot become a map. Otherwise the
  // crop itself and the panel already show what will be kept.
  // Goal-gradient effect: the cue names how many stations are still missing,
  // so the reader sees the gap close as the frame grows instead of reading
  // the same threshold sentence until it silently turns off.
  if (surface === "frame") {
    const missing = MINIMUM_FRAME_STATIONS - visibleStationCount;
    return missing > 0
      ? {
        tone: "alert",
        text: `${missing} more ${missing === 1 ? "station" : "stations"} needed. Select more stations with Rectangle or Lasso.`,
      }
      : null;
  }

  // Travelling teaches the gesture once and then gets out of the way.
  if (surface === "explore") {
    return hasSelection
      ? null
      : { tone: "step", text: "Click a station to travel. Double-click to read its articles." };
  }

  return null;
}

// Aesthetic-usability effect: a well-drawn button that is disabled with no
// stated reason still reads as a broken product. This note sits beside the
// action and names the exact condition that unblocks it.
export function journeyGateNote(trackCount = 0) {
  return trackCount
    ? `${trackCount} ${routeWord(trackCount)} ready to travel.`
    : "Add at least one route to start the journey.";
}
