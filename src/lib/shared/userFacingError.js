// Nielsen #9: an error message names the problem in plain language and says
// what to do next. Raw provider messages stay in the console for debugging.
const FALLBACK = "Something went wrong. Please try again.";

const TRANSLATIONS = [
  {
    match: /openai_api_key/i,
    message: "Calculated routes need an OpenAI key on the server. You can still choose Manual route and pick the stops yourself.",
  },
  {
    match: /openai/i,
    message: "The route service did not respond. Try again in a moment, or draw the route yourself.",
  },
  {
    match: /google news/i,
    message: "Could not reach Google News. Check your connection and try again.",
  },
  {
    match: /failed to fetch|networkerror|load failed|network request failed/i,
    message: "Could not reach the server. Check your connection and try again.",
  },
  {
    match: /unexpected token|not valid json|unexpected end of json/i,
    message: "The server returned an unexpected response. Try again in a moment.",
  },
  {
    match: /at least two displayed stations/i,
    message: "A route needs at least two stations. Zoom out or pan until more stations are in view.",
  },
  {
    match: /at least two readable article bodies/i,
    message: "Map suggestions need at least two readable articles. You can still build the map yourself.",
  },
  {
    match: /no semantic route|no route was found/i,
    message: "No route was found between these stations. Zoom out to include more stations, or draw the route yourself.",
  },
  {
    match: /news keyword is required|news search query is required/i,
    message: "Enter a person, organisation, or topic to follow.",
  },
];

export function userFacingError(error, { fallback = FALLBACK } = {}) {
  const raw = String(error?.message ?? error ?? "").trim();
  if (!raw) return fallback;
  const translation = TRANSLATIONS.find(({ match }) => match.test(raw));
  if (translation) return translation.message;
  return /[.!?]$/.test(raw) ? raw : `${raw}.`;
}

export function toUserFacingError(error) {
  const friendly = new Error(userFacingError(error));
  friendly.cause = error;
  return friendly;
}
