import test from "node:test";
import assert from "node:assert/strict";
import { userFacingError } from "../src/lib/shared/userFacingError.js";

test("map suggestion body failures explain the recovery path", () => {
  assert.equal(
    userFacingError(new Error("At least two readable article bodies are needed to suggest a map. You can still build it yourself.")),
    "Map suggestions need at least two readable articles. You can still build the map yourself.",
  );
});
