import test from "node:test";
import assert from "node:assert/strict";
import { streamMapPlanSuggestions } from "../src/features/map/services/streamMapPlanSuggestions.ts";

function streamResponse(events) {
  return new Response(events.map((event) => JSON.stringify(event)).join("\n"), {
    headers: { "Content-Type": "application/x-ndjson" },
  });
}

test("suggestion stream reports agent activity and returns its result", async () => {
  const activities = [];
  const originalInfo = console.info;
  console.info = () => undefined;

  try {
    const expected = { plans: [{ key: "timeline" }] };
    const result = await streamMapPlanSuggestions({ keywords: "energy" }, {
      fetchImpl: async () => streamResponse([
        { type: "activity", activity: { stage: "reviewing", message: "Reviewing 12 articles" } },
        { type: "activity", activity: { stage: "compiling", message: "Compiling map option 1 of 1" } },
        { type: "result", result: expected },
      ]),
      onActivity: (activity) => activities.push(activity),
    });

    assert.deepEqual(result, expected);
    assert.deepEqual(activities, [
      { stage: "reviewing", message: "Reviewing 12 articles" },
      { stage: "compiling", message: "Compiling map option 1 of 1" },
    ]);
  } finally {
    console.info = originalInfo;
  }
});

test("suggestion stream rejects an invalid activity stage", async () => {
  await assert.rejects(
    streamMapPlanSuggestions({}, {
      fetchImpl: async () => streamResponse([
        { type: "activity", activity: { stage: "thinking-secretly", message: "Hidden reasoning" } },
      ]),
      onActivity: () => undefined,
    }),
    /invalid activity/i,
  );
});
