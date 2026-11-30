import test from "node:test";
import assert from "node:assert/strict";
import { coverageProgress, coverageProgressLabel } from "../src/lib/coverage/coverageProgress.js";

test("coverage progress exposes settled and retryable article counts", () => {
  const progress = coverageProgress([
    { content_status: "ok" },
    { content_status: "unavailable" },
    { content_status: "loading", rss_url: "https://example.com/article" },
  ]);
  assert.deepEqual(progress, {
    total: 3,
    settled: 2,
    failed: 1,
    remaining: 1,
    ready: false,
    fraction: 2 / 3,
  });
  assert.equal(coverageProgressLabel(progress), "Loading 2 / 3 articles");
});

test("completed coverage identifies retryable failures", () => {
  const progress = coverageProgress([{ content_status: "ok" }, { content_status: "unavailable" }]);
  assert.equal(coverageProgressLabel(progress), "2 / 2 articles · 1 needs retry");
});

test("full-text streaming advances against the requested edition size", () => {
  const options = { expectedTotal: 3, isSearching: true };
  const articles = [{ content_status: "ok" }];
  assert.equal(coverageProgress([], options).total, 3);
  assert.equal(coverageProgress([], options).fraction, 0);
  assert.equal(coverageProgress(articles, options).fraction, 1 / 3);
  assert.equal(coverageProgress(articles, options).ready, false);
  articles.push({ content_status: "ok" }, { content_status: "ok" });
  assert.equal(coverageProgress(articles, options).fraction, 1);
  assert.equal(coverageProgress(articles, options).ready, false);
  assert.equal(coverageProgress(articles).ready, true);
});

test("a short full-text result uses its actual total once the search ends", () => {
  const articles = [{ content_status: "ok" }];
  assert.equal(coverageProgress(articles, { expectedTotal: 3, isSearching: true }).remaining, 2);
  assert.equal(coverageProgress(articles).total, 1);
  assert.equal(coverageProgress(articles).ready, true);
});
