export function semanticAxisLabels(axis = {}, fallback = {}) {
  axis ||= {};
  fallback ||= {};
  const upper = String(axis.upper || fallback.upper || "").trim();
  const lower = String(axis.lower || fallback.lower || "").trim();
  if (!upper || !lower || axis.kind === "constant") return [];
  const entityAxis = axis.kind === "entity_contrast";
  return [
    {
      value: 1,
      label: upper,
      detail: "Y · meaning · +1",
    },
    {
      value: 0,
      label: entityAxis ? "Shared context" : "Neutral",
      detail: "Y · meaning · 0",
    },
    {
      value: -1,
      label: lower,
      detail: "Y · meaning · -1",
    },
  ];
}

export function wrapSemanticAxisLabel(label, maximum = 16) {
  const words = String(label).trim().split(/\s+/).filter(Boolean);
  const lines = [];
  words.forEach((word) => {
    const current = lines.at(-1);
    if (current && `${current} ${word}`.length <= maximum) lines[lines.length - 1] += ` ${word}`;
    else if (lines.length < 2) lines.push(word);
  });
  if (words.join(" ") !== lines.join(" ")) lines[1] = `${lines[1]?.replace(/…$/, "") ?? ""}…`;
  return lines.length ? lines : ["Meaning"];
}
