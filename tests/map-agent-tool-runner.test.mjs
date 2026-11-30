import test from "node:test";
import assert from "node:assert/strict";
import {
  runMapAgentToolCalls,
} from "../src/features/map-agent/services/runMapAgentToolCalls.ts";

const articles = [{
  id: "article-1",
  title: "A consequential development",
  publisher: "Example News",
  timestamp: "2026-09-07T08:00:00.000Z",
  content_status: "ok",
  content_md: "The complete reporting body.",
}];

test("runner executes function calls and preserves their call IDs", async () => {
  const outputs = await runMapAgentToolCalls([
    { type: "message", role: "assistant", content: [] },
    {
      type: "function_call",
      call_id: "call-1",
      name: "get_article_details",
      arguments: JSON.stringify({ articleIds: ["article-1"] }),
    },
  ], { articles });

  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].type, "function_call_output");
  assert.equal(outputs[0].call_id, "call-1");
  assert.equal(JSON.parse(outputs[0].output)[0].fullText, "The complete reporting body.");
});

test("runner returns tool errors so the model can recover", async () => {
  const [output] = await runMapAgentToolCalls([{
    type: "function_call",
    call_id: "call-2",
    name: "get_article_details",
    arguments: "not-json",
  }], { articles });

  assert.deepEqual(JSON.parse(output.output), {
    error: "Tool arguments must be valid JSON.",
  });
});

test("runner rejects malformed function-call envelopes", async () => {
  await assert.rejects(
    runMapAgentToolCalls([{
      type: "function_call",
      name: "get_article_details",
      arguments: "{}",
    }], { articles }),
    /non-empty call_id/,
  );
});
