import assert from "node:assert/strict";
import test from "node:test";
import { requestFullTextCoverage, requestCoverage } from "../src/features/search/services/coverageService.ts";
import { loadRouteFinders, parseRouteCapabilities } from "../src/features/routes/services/routeCapabilities.ts";
import { requestJson } from "../src/lib/http/requestJson.ts";

const article = { id: "article-1", title: "墨尔本 news", timestamp: "2026-09-06T00:00:00.000Z", semanticY: 0.4 };
const coverage = { query: "news", articles: [article], window: { from: "2026-09-01", to: "2026-09-06" } };
const request = { query: "news", windowDays: 7, maxArticles: 24, fullTextOnly: true };

test("streamed coverage preserves split UTF-8, article order and a final event without a newline", async context => {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(`${JSON.stringify({ type: "article", article })}\n${JSON.stringify({ type: "complete", result: coverage })}`);
  const stream = new ReadableStream({ start(controller) {
    Array.from(bytes).forEach(byte => controller.enqueue(Uint8Array.of(byte)));
    controller.close();
  } });
  context.mock.method(globalThis, "fetch", async () => new Response(stream));
  const received = [];
  assert.deepEqual(await requestFullTextCoverage(request, article => received.push(article)), coverage);
  assert.deepEqual(received, [article]);
  assert.equal(stream.locked, false);
});

test("completion cancels an unfinished transport and releases its reader", async context => {
  let wasCancelled = false;
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode(`${JSON.stringify({ type: "complete", result: coverage })}\n`)); },
    cancel() { wasCancelled = true; },
  });
  context.mock.method(globalThis, "fetch", async () => new Response(stream));
  await requestFullTextCoverage(request);
  assert.equal(wasCancelled, true);
  assert.equal(stream.locked, false);
});

test("stream failures and truncated coverage cannot be treated as completed searches", async context => {
  const responses = [
    new Response(`${JSON.stringify({ type: "error", error: "Publisher unavailable" })}\n`),
    new Response(`${JSON.stringify({ type: "article", article })}\n`),
    new Response(`${JSON.stringify({ type: "complete", result: { query: "news", articles: [{}] } })}\n`),
  ];
  context.mock.method(globalThis, "fetch", async () => responses.shift());
  await assert.rejects(requestFullTextCoverage(request), /Publisher unavailable/);
  await assert.rejects(requestFullTextCoverage(request), /ended before/);
  await assert.rejects(requestFullTextCoverage(request), /invalid coverage/);
});

test("preview responses preserve article geometry and reject malformed coverage", async context => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () => Response.json(coverage));
  assert.deepEqual(await requestCoverage(request), coverage);
  fetchMock.mock.mockImplementation(async () => Response.json({ query: "news", articles: null }));
  await assert.rejects(requestCoverage(request), /invalid coverage/);
});

test("route discovery filters manual solvers, preserves defaults and rejects malformed options", async context => {
  const automatic = { id: "coverage_path", label: "Coverage", description: "Cover the scope", input: "scope", default: true, defaults: { direction: "ascending", maxStops: 8 } };
  context.mock.method(globalThis, "fetch", async () => Response.json({ routeFinders: [
    { ...automatic, id: "manual", input: "ordered_articles" }, automatic,
  ] }));
  assert.deepEqual(await loadRouteFinders(new AbortController().signal), [automatic]);
  assert.throws(() => parseRouteCapabilities({ routeFinders: [{ ...automatic, defaults: { maxStops: "eight" } }] }), /invalid path finders/);
});

test("HTTP errors retain status for non-JSON bodies and cancellation is not translated", async context => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () => new Response("Bad gateway", { status: 502 }));
  await assert.rejects(requestJson("/test", {}, { logError: false }), /502/);
  const aborted = new DOMException("Aborted", "AbortError");
  fetchMock.mock.mockImplementation(async () => { throw aborted; });
  await assert.rejects(requestJson("/test", {}, { logError: false }), error => error === aborted);
});
