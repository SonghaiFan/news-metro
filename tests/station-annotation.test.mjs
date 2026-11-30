import test from "node:test";
import assert from "node:assert/strict";
import { formatStationAnnotationTitle } from "../src/lib/map/stationAnnotation.js";

const words = (text) => text.replace(/…$/, "").split(/\s+/).filter(Boolean);

test("card titles keep reading order across both lines", () => {
  const title = "Australia has the ingredients to build a local battery industry";
  const formatted = formatStationAnnotationTitle(title);
  const [first, second] = formatted.split("\n");
  assert.equal(first, "Australia has the");
  assert.ok(second.startsWith("ingredients to build"));
  // Every shown word is the next word of the headline.
  assert.deepEqual(words(formatted), words(title).slice(0, words(formatted).length));
});

test("short titles stay on one line and long ones end with an ellipsis", () => {
  assert.equal(formatStationAnnotationTitle("Chip rules tighten"), "Chip rules tighten");
  const formatted = formatStationAnnotationTitle(
    "Government announces sweeping new rules for critical minerals processing and refining investment",
  );
  assert.equal(formatted.split("\n").length, 2);
  assert.ok(formatted.endsWith("…"));
  for (const line of formatted.split("\n")) assert.ok(line.length <= 24);
});

test("the extra-article count follows the title", () => {
  const formatted = formatStationAnnotationTitle("Lithium prices fall", 3);
  assert.equal(formatted, "Lithium prices fall\n+ others 3");
  assert.equal(formatStationAnnotationTitle("Ore", 2), "Ore + others 2");
});
