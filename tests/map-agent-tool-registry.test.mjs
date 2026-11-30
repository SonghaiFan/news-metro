import test from "node:test";
import assert from "node:assert/strict";
import {
  executeMapAgentTool,
  MAP_AGENT_TOOL_DEFINITIONS,
} from "../src/features/map-agent/tools/mapAgentToolRegistry.ts";

const articles = [{
  id: "article-1",
  title: "A consequential development",
  publisher: "Example News",
  timestamp: "2026-09-07T08:00:00.000Z",
  content_status: "ok",
  content_md: "The complete reporting body.",
}];

test("registry exposes every registered tool definition", () => {
  assert.deepEqual(
    MAP_AGENT_TOOL_DEFINITIONS.map(({ name }) => name),
    ["inspect_corpus", "get_article_details", "search_news", "hide_articles", "evaluate_map"],
  );
});

test("registry dispatches a tool call by name", async () => {
  const result = await executeMapAgentTool(
    "get_article_details",
    { articleIds: ["article-1"] },
    { articles },
  );

  assert.deepEqual(result, [{
    id: "article-1",
    title: "A consequential development",
    publisher: "Example News",
    publishedAt: "2026-09-07T08:00:00.000Z",
    fullText: "The complete reporting body.",
  }]);
});

test("registry rejects unknown tool names", async () => {
  await assert.rejects(
    executeMapAgentTool("unregistered_tool", {}, { articles }),
    /Unknown map agent tool: unregistered_tool/,
  );
});
