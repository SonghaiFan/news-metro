import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_EDITION,
  prepareDemoEdition,
} from "../src/features/demo/services/demoEdition.ts";
import { planRoutes } from "../src/domain/mapPlans.js";

test("demo Read options carry production-compiled map documents", async () => {
  const preparedEdition = await prepareDemoEdition();

  assert.equal(preparedEdition.presets.length, DEMO_EDITION.presets.length);
  preparedEdition.presets.forEach((preset) => {
    assert.ok(preset.document?.frame?.id);
    assert.ok(preset.document.frame.stations.length > 0);
    assert.equal(preset.document.frame.tracks.length, planRoutes(preset.plan).length);
    assert.equal(preset.document.provenance.mapPlan.title, preset.plan.title);
  });
});

test("demo preparation is cached without mutating the fixture catalog", async () => {
  const preparedEdition = await prepareDemoEdition();

  assert.ok(DEMO_EDITION.presets.every(({ document }) => document === null));
  assert.equal(await prepareDemoEdition(), preparedEdition);
});
