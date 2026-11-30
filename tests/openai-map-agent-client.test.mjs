import test from "node:test";
import assert from "node:assert/strict";
import {
  createOpenAIMapAgentClient,
} from "../src/features/map-agent/adapters/createOpenAIMapAgentClient.ts";
import {
  clearMapAgentTraces,
  readMapAgentTraces,
} from "../src/features/map-agent/debug/mapAgentTraceStore.ts";

test("OpenAI client sends a Responses request and reads its output", async () => {
  let requestUrl = "";
  let requestInit;
  const client = createOpenAIMapAgentClient({
    apiKey: "test-key",
    model: "test-model",
    fetchImpl: async (url, init) => {
      requestUrl = String(url);
      requestInit = init;
      return new Response(JSON.stringify({
        output: [{ type: "message", content: [] }],
        output_text: "Final proposal",
      }));
    },
  });

  const result = await client({
    instructions: "Design a map.",
    input: [{ role: "user", content: "A question" }],
    tools: [],
    toolChoice: { type: "function", name: "inspect_corpus" },
    responseFormat: {
      type: "json_schema",
      name: "map_plan",
      strict: true,
      schema: { type: "object" },
    },
  });
  const body = JSON.parse(requestInit.body);

  assert.equal(requestUrl, "https://api.openai.com/v1/responses");
  assert.equal(requestInit.method, "POST");
  assert.equal(requestInit.headers.Authorization, "Bearer test-key");
  assert.equal(body.model, "test-model");
  assert.equal(body.instructions, "Design a map.");
  assert.equal(body.tool_choice.name, "inspect_corpus");
  assert.equal(body.text.format.name, "map_plan");
  assert.equal(result.outputText, "Final proposal");
});

test("OpenAI client surfaces provider errors", async () => {
  const client = createOpenAIMapAgentClient({
    apiKey: "test-key",
    model: "test-model",
    fetchImpl: async () => new Response(
      JSON.stringify({ error: { message: "Request rejected." } }),
      { status: 400 },
    ),
  });

  await assert.rejects(
    client({ instructions: "Design.", input: [], tools: [] }),
    /Request rejected/,
  );
});

test("OpenAI client can request and log a reasoning summary without logging the API key", async () => {
  clearMapAgentTraces();
  const logs = [];
  const originalInfo = console.info;
  console.info = (...args) => logs.push(args.join(" "));
  try {
    const client = createOpenAIMapAgentClient({
      apiKey: "secret-test-key",
      model: "reasoning-model",
      reasoningEffort: "medium",
      logRequests: true,
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(init.body);
        assert.deepEqual(body.reasoning, { effort: "medium", summary: "auto" });
        return new Response(JSON.stringify({
          output: [{
            type: "reasoning",
            summary: [{ type: "summary_text", text: "I compared the available evidence." }],
          }, { type: "message", content: [] }],
          output_text: "Final proposal",
        }));
      },
    });

    await client({
      instructions: "Design a map.",
      input: [{ role: "user", content: "A question" }],
      tools: [],
    });

    assert.match(logs.join("\n"), /Design a map/);
    assert.match(logs.join("\n"), /MAP AGENT · TURN 1 · REQUEST/);
    assert.match(logs.join("\n"), /MAP AGENT · TURN 1 · RESPONSE/);
    assert.match(logs.join("\n"), /"output_text": "Final proposal"/);
    assert.match(logs.join("\n"), /I compared the available evidence/);
    assert.doesNotMatch(logs.join("\n"), /secret-test-key/);
    const traces = readMapAgentTraces();
    assert.deepEqual(traces.map(({ kind }) => kind), ["request", "response", "reasoning_summary"]);
    assert.equal(traces[0].sessionId, traces[2].sessionId);
    assert.equal(traces[2].payload, "I compared the available evidence.");
  } finally {
    console.info = originalInfo;
    clearMapAgentTraces();
  }
});
