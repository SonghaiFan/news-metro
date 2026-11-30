# Architecture migration validation — 2026-09-06

This is the first migration batch, not a declaration that all components meet the
150-line limit or that all source files are strictly typed.

- `npm run typecheck`: passed for migrated TypeScript.
- `npm test`: 46 passed, including six new service tests covering split UTF-8,
  missing terminal newlines, transport cancellation, truncated/error streams,
  malformed coverage and route capabilities, and non-JSON HTTP failures.
- `git diff --check`: passed.
- Standard production build: blocked by Turbopack's worker port binding failing
  with `Operation not permitted`, including an escalated retry.
- Alternate `npm run build -- --webpack`: failed resolving
  `jsdom/lib/jsdom/living/generated/utils` through Paper's Node emulation module.
  No bundler configuration change was made to conceal either failure.

The running localhost application was checked in a fresh browser tab:

1. Empty search starts disabled; a one-character query shows its validation error.
2. Changing the article limit to 12 updates the advanced-search summary and hint.
3. Searching Australia critical minerals enters Read, displays articles, and
   reaches a ready map suggestion.
4. Build it yourself enters Context; Rectangle opens the migrated selection
   overlay, and Escape cancels it.
5. Locking context opens Routes; the discovered finder defaults to Coverage path.
6. Selecting Publication order and finding a route creates one route with 11 stops.
7. Explore retains that route and the same `paper-view-0` canvas identifier.

Full pointer-drag selection and a live full-text search were not exercised in this
browser pass. The streaming protocol was verified with deterministic service
tests. No production deployment was performed.

## Second batch: article hydration and stage navigation

`App.jsx` is now 1,354 lines (1,543 after the first batch; 1,651 before migration).
Article requests, queueing, hydration updates, stage timing and hover previews
were extracted into typed services and hooks. These are separate responsibilities,
not a single replacement application hook.

- Strict type checking and all 52 tests passed.
- New service tests cover request deduplication, priority promotion, edition reset
  during same-ID requests, discarded queued work, cache failure isolation,
  explicit retries, irrelevant cached articles, and article identity preservation.
- A React hook test checks cancellation before/after an animation frame, immediate
  reduced-motion transitions, and unmount cleanup.
- The standard production build was retried after the environment permission
  change and still failed with the same worker port-binding error. Production
  build success remains unverified.

A fresh browser tab exercised a 24-article search, settled on 21 articles, opened
readable body text and returned focus to the article button on Escape. Manual
Context → Routes → Explore created one publication-order route with 21 stops and
retained `paper-view-0`. A hover preview also appeared after route creation.
Automatic suggestions for this search reported that no valid grounded map could
be produced after correction; that path did not pass in this run. The manual
fallback remained usable.

## Third batch: canvas axes and repeated work

The updated file-length guidelines are documented in the architecture overview.
`ArticleNodeCanvas.jsx` is now 1,210 lines, down from 1,670; the remaining canvas
orchestration still exceeds the component guideline and is not considered fully
migrated. The horizontal/vertical rendering adapters are 182/158 lines, and the
axis subscription/scheduling hook is 91 lines. Small cohesive helpers were not
padded to meet a minimum length.

- All 57 tests and strict TypeScript checking passed, as did `git diff --check`.
- Five new axis tests verify cached force-layout reuse, per-axis invalidation,
  article membership changes, keyed SVG element reuse, constant semantic axes,
  horizontal/vertical coordinate mapping, compiled date bounds and offscreen
  guide cleanup. Repeating unchanged projections makes no additional force-layout
  calls; moving only X leaves the Y layout cached. This is a targeted computation
  improvement, not a measured end-to-end frame-rate claim.
- The scatter canvas now memoizes its article index by the article array, so
  modifier/selection state changes do not rebuild the lookup.
- The current local preview rendered the time ticks, semantic reference line and
  two-route map. Responsive coordinate mapping was verified in DOM adapter tests;
  a live mobile resize was not performed in this pass.
- Production build success remains unverified under the previously reported
  environment limitation.

## Fourth batch: reader feature boundaries

The article reader now lives in `src/features/read`. Its modal assembly is 64
lines; article content, stack navigation and map-neighbour controls are separate
UI components. The former 313-line legacy modal has been removed.

- `useArticleReaderContext` owns article indexes, route-neighbour grouping and
  station-stack derivation.
- `useArticleReaderDialog` owns focus containment, keyboard navigation, return
  focus, scroll locking and stack animation timing.
- The UI components receive prepared state and callbacks, so the modal does not
  combine document-level side effects with its visual structure.
- TypeScript checking, all 57 automated tests and `git diff --check` passed.
  Browser validation was intentionally not performed for this batch.

## Fifth batch: map-view adapters

`metroflowView.js` was an oversized mixed utility containing frame constraints,
camera movement, pointer input, track reveal, travel animation, hit testing and
hover styling. It is now a 218-line compatibility facade. Its public exports
are unchanged, so callers continue to import from one map-view boundary.

- Frame constraints, camera navigation and canvas input use explicit callbacks
  for view constraints and change notifications instead of reaching across
  module state.
- Track reveal, route travel, hit testing and hover effects each own their
  Paper.js state and cleanup. The largest extracted adapter is 184 lines.
- TypeScript checking, all 57 automated tests and `git diff --check` passed.
  Browser validation was intentionally not performed for this batch.

## Sixth batch: narrative-composer boundaries

`NarrativeComposer` is still the next oversized map component, but its visual
shell and two independent side-effect domains are no longer embedded in the
component. It moved from 686 to 610 lines in this batch.

- `NarrativeToolbar` and `NarrativeCanvasOverlays` are presentational
  components; the composer prepares their callbacks and state.
- `useNarrativeHistory` owns model and internal undo/redo restoration.
- `useNarrativeFocus` owns external article/station focus, route lookup and
  travel cleanup, keyed only by the incoming focus request.
- TypeScript checking, all 57 automated tests and `git diff --check` passed.
  Browser validation was intentionally not performed for this batch.

## Seventh batch: narrative canvas lifecycle

`NarrativeComposer` is now 212 lines, down from 686. It composes UI, hooks and
adapters without directly managing Paper.js event registration or resize state.

- Canvas initialization, resize/reveal scheduling, redraw/commit operations and
  pointer input each have a dedicated adapter.
- The lifecycle hook owns setup, view publication and complete cleanup of DOM,
  Paper.js and animation resources; external focus, semantic updates and model
  history remain separate hooks.
- All extracted adapters are 34–182 lines and the lifecycle hook is 112 lines.
- TypeScript checking, all 57 automated tests and `git diff --check` passed.
  Browser validation was intentionally not performed for this batch.
