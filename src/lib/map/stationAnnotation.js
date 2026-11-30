export const STATION_ANNOTATION_CARD = Object.freeze({
  width: 260,
  height: 100,
  imageSize: 70,
  padding: 12,
  textGap: 12,
});

const annotationDateFormatter = new Intl.DateTimeFormat("en-AU", {
  day: "numeric", month: "short", year: "numeric",
});

export function formatStationAnnotationTitle(value, additionalArticleCount = 0, maximumLineLength = 24) {
  const words = String(value ?? "").replace(/…$/, "").split(/\s+/).filter(Boolean);
  // The count is one unit, so it never splits as "… +" / "others 3".
  if (additionalArticleCount > 0) words.push(`+ others ${additionalArticleCount}`);
  const lines = ["", ""];
  let target = 0;
  for (const word of words) {
    // Fill line one, then line two; never return to line one, or words leave reading order.
    if (target === 0 && lines[0] && lines[0].length + word.length + 1 > maximumLineLength) target = 1;
    if (!lines[target]) lines[target] = word;
    else if (lines[target].length + word.length + 1 <= maximumLineLength) lines[target] += ` ${word}`;
    else return `${lines[0]}\n${lines[1].slice(0, Math.max(0, maximumLineLength - 1)).trimEnd()}…`.trim();
  }
  return lines.filter(Boolean).join("\n");
}

export function formatStationAnnotationDate(value) {
  const date = new Date(value ?? "");
  return Number.isNaN(date.getTime()) ? "" : annotationDateFormatter.format(date);
}
