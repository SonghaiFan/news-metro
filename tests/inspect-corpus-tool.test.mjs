import test from "node:test";
import assert from "node:assert/strict";
import {
  INSPECT_CORPUS_TOOL,
  runInspectCorpusTool,
} from "../src/features/map-agent/tools/inspectCorpusTool.ts";

const articles = [{
  id: "later",
  title: "Later development",
  publisher: "Example News",
  timestamp: "2026-09-07T09:00:00.000Z",
  content_status: "unavailable",
}, {
  id: "earlier",
  title: "Earlier development",
  timestamp: "2026-09-06T09:00:00.000Z",
  content_status: "ok",
  content_md: "Full reporting that must stay out of the catalog.",
  image_url: "https://images.example.com/cover.jpg",
}];

test("corpus inspection returns a chronological lightweight catalog", () => {
  const inspection = runInspectCorpusTool({}, { articles });

  assert.equal(inspection.articleCount, 2);
  assert.equal(inspection.readableArticleCount, 1);
  assert.deepEqual(inspection.dateRange, {
    start: "2026-09-06T09:00:00.000Z",
    end: "2026-09-07T09:00:00.000Z",
  });
  assert.deepEqual(
    inspection.articles.map(({ id }) => id),
    ["earlier", "later"],
  );
  assert.equal(inspection.articles[0].hasFullText, true);
  assert.equal("hasCoverImage" in inspection.articles[0], false);
  assert.equal("fullText" in inspection.articles[0], false);
});

test("corpus inspection rejects unrecognized arguments", () => {
  assert.throws(
    () => runInspectCorpusTool({ limit: 10 }, { articles }),
    /does not accept arguments/,
  );
});

test("corpus inspection publishes a strict no-argument schema", () => {
  assert.equal(INSPECT_CORPUS_TOOL.name, "inspect_corpus");
  assert.deepEqual(INSPECT_CORPUS_TOOL.parameters.required, []);
  assert.equal(INSPECT_CORPUS_TOOL.parameters.additionalProperties, false);
});
