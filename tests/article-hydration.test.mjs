import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { createArticleHydrator } from "../src/features/read/services/articleHydrator.ts";
import { updateHydratedArticle, updateHydratedArticles } from "../src/features/read/services/hydrationUpdates.ts";
import { parseArticleContent } from "../src/features/read/services/articleContent.ts";

const article = id => ({ id, title: id, timestamp: "2026-09-06", rss_url: `https://example.com/${id}`, content_status: "preview" });
const completed = candidate => ({ ...candidate, content_status: "ok", content_md: "Article body" });

function controlledHydrator(concurrency = 1) {
  const events = [], requests = [], resolvers = new Map();
  const hydrator = createArticleHydrator(event => events.push(event), {
    concurrency, readCache: candidate => candidate, writeCache: () => {},
    request: candidate => new Promise(resolve => { requests.push(candidate.id); resolvers.set(candidate.id, resolve); }),
  });
  return { hydrator, events, requests, resolver: id => resolvers.get(id), finish: id => resolvers.get(id)(completed(article(id))) };
}

test("article requests deduplicate and visible articles move ahead of background work", async () => {
  const { hydrator, requests, finish } = controlledHydrator();
  const first = hydrator.hydrate(article("first"));
  const background = hydrator.hydrate(article("background"));
  const visible = hydrator.hydrate(article("visible"));
  assert.equal(hydrator.hydrate(article("visible"), { priority: true }), visible);
  await setImmediate();
  assert.deepEqual(requests, ["first"]);
  finish("first");
  await first;
  await setImmediate();
  assert.deepEqual(requests, ["first", "visible"]);
  finish("visible");
  await visible;
  await setImmediate();
  finish("background");
  await background;
  assert.deepEqual(requests, ["first", "visible", "background"]);
});

test("reset settles queued work and prevents an old response overwriting the new edition", async () => {
  const { hydrator, events, requests, finish, resolver } = controlledHydrator();
  const oldRequest = hydrator.hydrate(article("same-id"));
  const discarded = hydrator.hydrate(article("queued"));
  await setImmediate();
  const resolveOld = resolver("same-id");
  hydrator.reset();
  assert.equal(await discarded, null);
  const current = hydrator.hydrate(article("same-id"));
  await setImmediate();
  resolveOld(completed(article("same-id")));
  assert.equal(await oldRequest, null);
  assert.equal(events.filter(event => event.kind === "resolved").length, 0);
  assert.equal(hydrator.hydrate(article("same-id")), current);
  finish("same-id");
  assert.deepEqual(await current, completed(article("same-id")));
  assert.deepEqual(requests, ["same-id", "same-id"]);
});

test("cache failures cannot turn successful article extraction into unavailable content", async () => {
  const events = [];
  const hydrator = createArticleHydrator(event => events.push(event), {
    readCache: () => { throw new Error("Storage blocked"); },
    writeCache: () => { throw new Error("Quota exceeded"); },
    request: async candidate => completed(candidate),
  });
  assert.equal((await hydrator.hydrate(article("one"))).content_status, "ok");
  assert.deepEqual(events.map(event => event.kind), ["status", "status", "resolved"]);
});

test("unavailable articles only retry explicitly and irrelevant cached content is removed", async () => {
  let requestCount = 0;
  const events = [];
  const hydrator = createArticleHydrator(event => events.push(event), {
    readCache: candidate => candidate,
    writeCache: () => {},
    request: async candidate => { requestCount += 1; return completed(candidate); },
  });
  const unavailable = { ...article("one"), content_status: "unavailable" };
  await hydrator.hydrate(unavailable);
  assert.equal(requestCount, 0);
  await hydrator.hydrate(unavailable, { retry: true });
  assert.equal(requestCount, 1);
  const irrelevant = { ...article("two"), content_status: "irrelevant" };
  await hydrator.hydrate(irrelevant);
  const event = events.at(-1);
  assert.deepEqual(updateHydratedArticles([article("two")], event), []);
  assert.equal(updateHydratedArticle(article("two"), event), null);
});

test("cache hits retain unchanged article identity and queue status leaves the selected article alone", () => {
  const current = completed(article("one"));
  const articles = [current];
  assert.equal(updateHydratedArticles(articles, { kind: "cached", article: { ...current } }), articles);
  assert.equal(updateHydratedArticle(current, { kind: "status", status: "queued", article: current }, false), current);
  assert.throws(() => parseArticleContent(completed(article("other")), current.id), /invalid article content/);
});
