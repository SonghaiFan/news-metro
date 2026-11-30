import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const topic of ["minerals", "chips", "housing", "socialmedia", "datacentres"]) {
  test(`${topic} is a self-contained fictional edition with valid article references`, () => {
    const edition = JSON.parse(readFileSync(new URL(`../public/featured/${topic}.json`, import.meta.url), "utf8"));
    assert.match(edition.query, /fictional example/);
    assert.equal(edition.articles.length, 10);
    const ids = new Set(edition.articles.map(a => a.id));
    for (const a of edition.articles) {
      assert.equal(a.publisher, "Fictional Example Desk");
      assert.equal(a.content_status, "ok");
      assert.match(a.content_md, /Fictional example, not a news report/);
      assert.equal(a.image_url, undefined);
      assert.equal(a.full_text_url, undefined);
    }
    const stationIds = new Set();
    const collectStations = value => {
      if (Array.isArray(value)) return value.forEach(collectStations);
      if (!value || typeof value !== "object") return;
      if (typeof value.id === "string" && value.id.startsWith("station-")) stationIds.add(value.id);
      Object.values(value).forEach(collectStations);
    };
    edition.presets.forEach(preset => collectStations(preset.document));
    const visit = value => {
      if (Array.isArray(value)) return value.forEach(visit);
      if (!value || typeof value !== "object") return;
      if (typeof value.articleId === "string") assert.ok(ids.has(value.articleId), value.articleId);
      if (Array.isArray(value.articleIds)) value.articleIds.forEach(id => assert.ok(ids.has(id), id));
      if (Array.isArray(value.stationIds)) value.stationIds.forEach(id => assert.ok(stationIds.has(id), id));
      Object.values(value).forEach(visit);
    };
    assert.equal(edition.presets.length, 2);
    for (const preset of edition.presets) { assert.ok(preset.document); visit(preset.document); }
  });
}
