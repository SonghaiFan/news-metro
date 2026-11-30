import test from "node:test";
import assert from "node:assert/strict";
import {
  GET_ARTICLE_DETAILS_TOOL,
  runGetArticleDetailsTool,
} from "../src/features/map-agent/tools/getArticleDetailsTool.ts";

const articles = [{
  id: "article-1",
  title: "A consequential development",
  publisher: "Example News",
  timestamp: "2026-09-07T08:00:00.000Z",
  content_status: "ok",
  content_md: "# A consequential development\n\n![Chart](https://images.example.com/chart.jpg)\n\nThe [complete reporting](https://example.com/report) body. More: https://example.com/source",
  image_url: "https://images.example.com/article.jpg",
}, {
  id: "article-2",
  title: "Unavailable reporting",
  timestamp: "2026-09-07T09:00:00.000Z",
  content_status: "unavailable",
}];

test("article details tool exposes full text from the current corpus", () => {
  const [details] = runGetArticleDetailsTool(
    { articleIds: ["article-1"] },
    { articles },
  );

  assert.equal(details.id, "article-1");
  assert.equal(details.publisher, "Example News");
  assert.match(details.fullText, /complete reporting body/);
  assert.doesNotMatch(details.fullText, /https?:\/\//);
  assert.doesNotMatch(details.fullText, /!\[|chart\.jpg/);
  assert.equal("imageUrl" in details, false);
});

test("article details tool cannot escape the current corpus", () => {
  assert.throws(
    () => runGetArticleDetailsTool({ articleIds: ["outside"] }, { articles }),
    /not in the current evidence corpus/,
  );
});

test("article details tool rejects articles without readable full text", () => {
  assert.throws(
    () => runGetArticleDetailsTool({ articleIds: ["article-2"] }, { articles }),
    /Full text.*unavailable/,
  );
});

test("article details tool publishes a strict function schema", () => {
  assert.equal(GET_ARTICLE_DETAILS_TOOL.name, "get_article_details");
  assert.equal(GET_ARTICLE_DETAILS_TOOL.strict, true);
  assert.equal(GET_ARTICLE_DETAILS_TOOL.parameters.additionalProperties, false);
  assert.equal(GET_ARTICLE_DETAILS_TOOL.parameters.properties.articleIds.maxItems, 10);
});

test("article details tool rejects duplicate batch IDs", () => {
  assert.throws(
    () => runGetArticleDetailsTool(
      { articleIds: ["article-1", "article-1"] },
      { articles },
    ),
    /must be unique/,
  );
});
