import test from "node:test";
import assert from "node:assert/strict";
import {
  runMapAgentSession,
} from "../src/features/map-agent/services/runMapAgentSession.ts";

test("session replays model output and tool results until a final answer", async () => {
  const requests = [];
  const activities = [];
  const responses = [{
    output: [{
      type: "function_call",
      call_id: "call-inspect",
      name: "inspect_corpus",
      arguments: "{}",
    }],
    outputText: "",
  }, {
    output: [{ type: "message", role: "assistant", content: [] }],
    outputText: "Use a two-route semantic map.",
  }];
  const createResponse = async (request) => {
    requests.push(request);
    return responses[requests.length - 1];
  };

  const result = await runMapAgentSession({
    question: "How did this story develop?",
    instructions: "Inspect the evidence before proposing a map.",
    context: { articles: [] },
    firstToolName: "inspect_corpus",
    responseFormat: {
      type: "json_schema",
      name: "map_plan",
      strict: true,
      schema: { type: "object" },
    },
    onActivity: (activity) => activities.push(activity),
  }, createResponse);

  assert.equal(result.finalText, "Use a two-route semantic map.");
  assert.equal(result.turnCount, 2);
  assert.equal(result.toolCallCount, 1);
  assert.equal(requests[0].tools.length, 5);
  assert.deepEqual(requests[0].toolChoice, {
    type: "function",
    name: "inspect_corpus",
  });
  assert.equal(requests[1].toolChoice, "auto");
  assert.equal(requests[1].responseFormat.name, "map_plan");
  assert.equal(requests[1].input[1].type, "function_call");
  assert.equal(requests[1].input[2].type, "function_call_output");
  assert.equal(requests[1].input[2].call_id, "call-inspect");
  assert.deepEqual(activities, [
    { stage: "reviewing", message: "Turn 1/6 · reviewing the index of 0 articles" },
    { stage: "reviewing", message: "Index ready · 0 readable articles available" },
    { stage: "designing", message: "Turn 2/6 · comparing evidence and shaping map options" },
    { stage: "designing", message: "Candidate map schemas drafted" },
  ]);
});

test("session enforces its required first evidence tool", async () => {
  await assert.rejects(
    runMapAgentSession({
      question: "Design a map.",
      instructions: "Inspect evidence.",
      context: { articles: [] },
      firstToolName: "inspect_corpus",
    }, async () => ({
      output: [{ type: "message", content: [] }],
      outputText: "Skipped inspection.",
    })),
    /must call inspect_corpus first/,
  );
});

test("session stops a model that never finishes using tools", async () => {
  let callNumber = 0;
  const createResponse = async () => ({
    output: [{
      type: "function_call",
      call_id: `call-${callNumber += 1}`,
      name: "inspect_corpus",
      arguments: "{}",
    }],
    outputText: "",
  });

  await assert.rejects(
    runMapAgentSession({
      question: "Design a map.",
      instructions: "Use evidence.",
      context: { articles: [] },
      maxTurns: 2,
    }, createResponse),
    /exceeded its 2-turn limit/,
  );
});

test("session requires a final answer after tool use ends", async () => {
  await assert.rejects(
    runMapAgentSession({
      question: "Design a map.",
      instructions: "Use evidence.",
      context: { articles: [] },
    }, async () => ({ output: [], outputText: "" })),
    /returned no final answer/,
  );
});

test("session reserves its last turn for the final schema", async () => {
  const toolChoices = [];
  let callNumber = 0;
  const result = await runMapAgentSession({
    question: "Design a map.",
    instructions: "Use evidence.",
    context: { articles: [] },
    maxTurns: 3,
  }, async (request) => {
    toolChoices.push(request.toolChoice);
    callNumber += 1;
    if (callNumber < 3) {
      return {
        output: [{
          type: "function_call",
          call_id: `call-${callNumber}`,
          name: "inspect_corpus",
          arguments: "{}",
        }],
        outputText: "",
      };
    }
    return { output: [], outputText: "Final schema" };
  });

  assert.equal(result.finalText, "Final schema");
  assert.deepEqual(toolChoices, ["auto", "auto", "none"]);
});

test("session activity names every article in a detail batch", async () => {
  const activities = [];
  let callNumber = 0;
  await runMapAgentSession({
    question: "Design a map.",
    instructions: "Read representative evidence.",
    context: { articles: [{
      id: "a1", title: "First development", timestamp: "2026-09-01",
      content_status: "ok", text: "First body",
    }, {
      id: "a2", title: "Second development", timestamp: "2026-09-02",
      content_status: "ok", text: "Second body",
    }] },
    onActivity: (activity) => activities.push(activity),
  }, async () => {
    callNumber += 1;
    return callNumber === 1 ? {
      output: [{
        type: "function_call",
        call_id: "details",
        name: "get_article_details",
        arguments: JSON.stringify({ articleIds: ["a1", "a2"] }),
      }],
      outputText: "",
    } : { output: [], outputText: "Final schema" };
  });

  assert.deepEqual(
    activities.filter(({ stage }) => stage === "reading").map(({ message }) => message),
    ["Reading 1/2 · First development", "Reading 2/2 · Second development"],
  );
});
