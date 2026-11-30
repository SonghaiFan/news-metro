import test from "node:test";
import assert from "node:assert/strict";
import { createSavedEdition, editionsToDrop, savedEditionKey } from "../src/features/shortcuts/services/savedEdition.ts";

const edition = {
  query: "AI  Chips", windowDays: 30, maxArticles: 24, fullTextOnly: false, window: null,
  articles: [{ id: "a", title: "A", timestamp: "2026-11-01", image_url: "https://example.com/a.jpg", content_md: "body", text: "body", content_status: "ok", editorialVector: [1] }],
  presets: [{ key: "p" }],
};

test("a saved edition keeps the story list and drops rebuildable article bodies", () => {
  const saved = createSavedEdition(edition, 5);
  assert.deepEqual(saved.articles, [{ id: "a", title: "A", timestamp: "2026-11-01", image_url: "https://example.com/a.jpg" }]);
  assert.deepEqual(saved.presets, [{ key: "p" }]);
  assert.equal(saved.savedAt, 5);
});

test("the same search updates one shortcut; different options make another", () => {
  assert.equal(savedEditionKey(edition), savedEditionKey({ ...edition, query: " ai chips " }));
  assert.notEqual(savedEditionKey(edition), savedEditionKey({ ...edition, windowDays: 7 }));
});

test("only the oldest editions are dropped past the limit", () => {
  const list = [1, 3, 2].map(savedAt => ({ ...createSavedEdition(edition, savedAt), key: String(savedAt) }));
  assert.deepEqual(editionsToDrop(list, 2), ["1"]);
});
