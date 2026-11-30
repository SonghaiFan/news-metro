import test from "node:test";
import assert from "node:assert/strict";
import { describeMapQuality } from "../src/domain/mapQuality.ts";

test("map quality translates measurements into actionable language", () => {
  const feedback = describeMapQuality({
    frameCoverage: 0.0875,
    dataInkRatio: 0.018,
  });

  assert.equal(feedback.frameCoverage.level, "very_low");
  assert.equal(feedback.dataInkRatio.level, "very_low");
  assert.match(feedback.frameCoverage.recommendation, /Broaden/);
  assert.match(feedback.dataInkRatio.recommendation, /detail|composition/);
  assert.doesNotMatch(JSON.stringify(feedback), /0\.0875|0\.018/);
});

test("map quality keeps the middle range balanced", () => {
  const feedback = describeMapQuality({
    frameCoverage: 0.5,
    dataInkRatio: 0.075,
  });

  assert.equal(feedback.frameCoverage.level, "balanced");
  assert.equal(feedback.dataInkRatio.level, "balanced");
});

test("map quality rejects invalid proportions", () => {
  assert.throws(
    () => describeMapQuality({ frameCoverage: 1.1, dataInkRatio: 0.05 }),
    /finite proportion/,
  );
});
