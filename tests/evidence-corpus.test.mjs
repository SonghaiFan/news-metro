import test from "node:test";
import assert from "node:assert/strict";
import { createEvidenceCorpus } from "../src/features/map-agent/services/createEvidenceCorpus.ts";
import { executeMapAgentTool } from "../src/features/map-agent/tools/mapAgentToolRegistry.ts";
import { createOpenAIMapAgentClient } from "../src/features/map-agent/adapters/createOpenAIMapAgentClient.ts";

const article = (id, title = id) => ({ id, title, timestamp: "2026-11-01T00:00:00Z", content_status: "ok", content_md: "Body" });
const hide = (corpus, articleIds, extra = {}) => executeMapAgentTool("hide_articles", { articles: articleIds.map(articleId => ({ articleId, reason: "too_thin", duplicateOf: "", explanation: "Little text.", ...extra })) }, corpus);
const make = (options = {}) => createEvidenceCorpus({ articles: ["a", "b", "c", "d"].map(id => article(id)), findArticles: async () => [], ...options });

test("follow-up searches add only new stories and stop at three", async () => {
  const corpus = make({ findArticles: async () => [article("a"), article("e", "New story"), article("f", "New  Story!")] });
  const result = await executeMapAgentTool("search_news", { query: "more" }, corpus);
  assert.deepEqual(result.added.map(({ id }) => id), ["e"]);
  await corpus.searchNews("two"); await corpus.searchNews("three");
  await assert.rejects(corpus.searchNews("four"), /Only 3/);
  assert.deepEqual(corpus.articles.map(({ id }) => id), ["a", "b", "c", "d", "e"]);
  assert.equal(corpus.curation().searches[0].addedCount, 1);
});

test("parallel searches cannot add one story twice", async () => {
  const corpus = make({ findArticles: async () => [article("e")] });
  await Promise.all([corpus.searchNews("one"), corpus.searchNews("two")]);
  assert.equal(corpus.articles.filter(({ id }) => id === "e").length, 1);
});

test("hiding is capped, and respects articles the reader kept", async () => {
  const corpus = make({ articles: ["a", "b", "c", "d", "e", "f"].map(id => article(id)), keepArticleIds: ["a"] });
  const result = await hide(corpus, ["a", "b", "c", "d", "missing"]);
  assert.deepEqual(result.hidden.map(({ articleId }) => articleId), ["b", "c"]);
  assert.deepEqual(result.refused.map(({ articleId }) => articleId), ["a", "d", "missing"]);
  await assert.rejects(hide(corpus, ["d"], { reason: "disagree" }), /supported reason/);
});

test("a hide the text does not support is refused", async () => {
  const long = id => ({ ...article(id, `Report ${id}`), content_md: `${id} `.repeat(400) });
  const body = "government announces minerals funding package processing plant western australia jobs exports".repeat(1);
  const corpus = make({ articles: [long("aaaa"), { ...article("b1", "Plant funded"), content_md: body }, { ...article("b2", "Money for minerals"), content_md: body }, long("cccc"), long("dddd"), long("eeee")] });
  assert.equal((await hide(corpus, ["aaaa"])).hidden.length, 0);
  assert.equal((await hide(corpus, ["aaaa"], { reason: "duplicate", duplicateOf: "cccc" })).hidden.length, 0);
  assert.equal((await hide(corpus, ["b2"], { reason: "duplicate", duplicateOf: "" })).hidden.length, 0);
  assert.equal((await hide(corpus, ["b2"], { reason: "duplicate", duplicateOf: "b1" })).hidden.length, 1);
  assert.equal((await hide(corpus, ["cccc"], { reason: "off_topic", explanation: "" })).hidden.length, 0);
  assert.equal((await hide(corpus, ["cccc", "dddd"], { reason: "off_topic" })).hidden.length, 1);
});

test("an article titled with the reader's search cannot be off topic", async () => {
  const titles = ["Why power regulators now decide where AI data centres go", "Local football results", "x", "y", "z"];
  const corpus = make({ query: "AI data centres energy", articles: titles.map((title, index) => article(String(index), title)) });
  const result = await hide(corpus, ["0", "1"], { reason: "off_topic" });
  assert.deepEqual(result.hidden.map(({ articleId }) => articleId), ["1"]);
});

test("an article the agent added and then hid never reaches the reader", async () => {
  const corpus = make({ findArticles: async () => [article("e")] });
  await corpus.searchNews("more");
  await hide(corpus, ["e"]);
  assert.deepEqual(corpus.curation().added, []);
  assert.deepEqual(corpus.curation().hidden, []);
});

test("models without reasoning support are not sent a reasoning effort", async () => {
  const bodies = [];
  const fetchImpl = async (_url, { body }) => { bodies.push(JSON.parse(body)); return Response.json({ output: [] }); };
  for (const model of ["gpt-4o-mini", "gpt-5.4"]) {
    await createOpenAIMapAgentClient({ apiKey: "test", model, reasoningEffort: "low", fetchImpl })({ instructions: "x", input: [], tools: [] });
  }
  assert.equal(bodies[0].reasoning, undefined);
  assert.equal(bodies[1].reasoning.effort, "low");
});
