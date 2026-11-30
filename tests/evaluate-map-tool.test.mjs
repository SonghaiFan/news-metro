import test from "node:test";
import assert from "node:assert/strict";
import {
  EVALUATE_MAP_TOOL,
  runEvaluateMapTool,
} from "../src/features/map-agent/tools/evaluateMapTool.ts";

test("map evaluation returns language instead of raw measurements", () => {
  const evaluation = runEvaluateMapTool({}, {
    articles: [],
    mapQualityMeasurements: {
      frameCoverage: 0.0875,
      dataInkRatio: 0.018,
    },
  });

  assert.equal(evaluation.frameCoverage.level, "very_low");
  assert.match(evaluation.frameCoverage.recommendation, /Broaden/);
  assert.equal(evaluation.dataInkRatio.level, "very_low");
  assert.match(evaluation.dataInkRatio.recommendation, /tighten/);
  assert.equal(
    Object.values(evaluation).flatMap(Object.values).some(
      (value) => typeof value === "number",
    ),
    false,
  );
});

test("map evaluation requires current local measurements", () => {
  assert.throws(
    () => runEvaluateMapTool({}, { articles: [] }),
    /has not been measured/,
  );
});

test("map evaluation publishes a strict no-argument schema", () => {
  assert.equal(EVALUATE_MAP_TOOL.name, "evaluate_map");
  assert.deepEqual(EVALUATE_MAP_TOOL.parameters.required, []);
  assert.equal(EVALUATE_MAP_TOOL.parameters.additionalProperties, false);
});
