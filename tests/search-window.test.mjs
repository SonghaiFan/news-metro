import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SEARCH_WINDOW_DAYS,
  normalizeSearchWindowDays,
  searchWindowLabel,
} from "../src/lib/coverage/searchWindow.js";
import {
  DEFAULT_SEARCH_ARTICLE_LIMIT,
  normalizeSearchArticleLimit,
} from "../src/lib/coverage/searchArticleLimit.js";

test("search coverage uses deliberate range presets", () => {
  assert.equal(DEFAULT_SEARCH_WINDOW_DAYS, 30);
  assert.equal(normalizeSearchWindowDays("90"), 90);
  assert.equal(normalizeSearchWindowDays(12), 30);
  assert.equal(searchWindowLabel(365), "Past year");
});

test("search coverage uses bounded article-count presets", () => {
  assert.equal(DEFAULT_SEARCH_ARTICLE_LIMIT, 24);
  assert.equal(normalizeSearchArticleLimit("48"), 48);
  assert.equal(normalizeSearchArticleLimit(81), 24);
});
