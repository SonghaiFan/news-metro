# Architecture

news_metro is one Next.js application. The browser and server share a repository and origin; there is no separate API service to configure.

## Product flow

```text
topic → Read coverage → choose a preset or build from scratch
                         ├─ preset → Frame + routes → Explore
                         └─ custom → Frame → Connect → Explore
```

Read gathers the corpus. Frame fixes the eligible articles and display resolution. Connect creates routes without changing that resolution. Explore travels the finished map. Returning to a completed stage is review-only until the reader makes an explicit edit.

## Runtime flow

```text
Google News RSS
  → article metadata and publisher extraction
  → time and semantic projection
  → visual-collision station grouping
  → immutable frame document
  → automatic or hand-drawn routes
  → Paper.js metro rendering and travel
```

Live AI planning, semantic projection, and automatic routes use `OPENAI_API_KEY`.

## Ownership

- **React** owns application state, panels, readers, dialogs, and accessibility.
- **Paper.js** owns map geometry, hit testing, route drawing, and camera movement.
- **D3** owns the time and meaning scales used to project articles.
- **MapPlanSpec** is the only contract for presets and AI-generated plans.
- **FrameDocument** is the immutable handoff between plan compilation and rendering.

Paper.js is the single camera owner. UI panels overlay the map and must not create a second canvas coordinate system.

## Server endpoints

- `POST /api/articles/search` gathers coverage.
- `POST /api/articles/content` extracts one readable article.
- `POST /api/articles/axis` applies a custom meaning axis while framing.
- `POST /api/articles/path` calculates a route through supplied stations.
- `POST /api/frames/compile` commits a manually cropped frame.
- `GET /api/map-capabilities` describes the current plan contract.
- `POST /api/map-plans/validate` validates a plan before expensive work.
- `POST /api/map-plans/compile` compiles a preset or generated plan.
- `POST /api/plans/suggest` creates map-plan suggestions from a question.
- `GET /health` reports service and optional embedding readiness.

See [Map Plan API](./map-plan-api.md) for the plan schema and a complete example.

## Repository layout

```text
src/app/             Next.js pages and route handlers
src/client/app/      Browser application composition
src/components/ui/   Design tokens and the primitives built on them
src/features/        Migrated TypeScript features with components/hooks/services
src/lib/http/        Shared transport returning unknown responses for validation
src/client/features/ Remaining JavaScript read, context, routes, and map UI
src/client/shared/   Cross-feature UI primitives
src/lib/             React-free helpers grouped by articles, coverage, read,
                     context, map, plans, workflow, async and http concerns
src/metroflow/       Paper.js metro renderer and editor kernel
src/domain/          Map-plan and frame contracts
src/server/          retrieval, extraction, embeddings, and route finding
src/server/fixtures/ checked-in offline sample
scripts/             fixture refresh and production verification
public/              static artwork and icons
```

Features import grouped helpers through `@/lib/...`. The groups keep article
presentation, coverage retrieval, editorial read layout, context controls, map
projection, cached plans and workflow labels separate without adding runtime
boundaries.

`src/lib/` and `src/metroflow/` hold no React and import no product feature, so
the dependency arrow runs one way: `domain -> lib/metroflow -> features ->
client`. Keep it that way; a helper that needs a feature belongs in that
feature. What remains of `features -> client` is the UI still awaiting
migration, not shared code.

Imports that leave their own folder use the `@/*` alias rather than counting
`../` levels; same-folder imports stay relative. The alias is resolved by
tsconfig for the editor, by the bundler at build time, and by
`scripts/alias-hook.mjs` for plain Node — the test runner and the MCP entry
point register it with `--import`, so a module reachable from Node is not
forced back onto relative paths.

## TypeScript migration

`npm run typecheck` checks migrated TypeScript with `strict: true`. Existing
JavaScript remains compatible through `allowJs`; `checkJs` is currently false.
Passing this check does not mean the legacy canvas and orchestration code is
fully typed. `npm test` enables Node's type stripping for service tests, including
on the supported Node 22 runtime.

Search owns its form, request lifecycle, coverage contracts, cache access and
NDJSON parsing in `src/features/search`. Its hook exposes lifecycle callbacks to
the application for resetting the current map and applying coverage; those map
mutations remain application responsibilities. Route discovery and selection live
in `src/features/routes`. Scope pointer/keyboard handling and Read presentation
timing live in their respective feature hooks. Components render these controllers
without implementing requests or input handlers inline.

Services validate network responses before passing them to typed hooks. Shared
HTTP transport returns `unknown`, preserves cancellation, and translates request
errors. Stream consumption preserves chunked UTF-8 and releases the reader on
completion and failure. Tailwind explicitly scans the migrated feature directory.

Article hydration is coordinated by `articleHydrator` and a typed priority queue.
The service publishes status/resolution events; `useArticleHydration` applies them
to the article list, selected article, reader and linked IDs. Resetting coverage
settles queued work and suppresses old responses, including requests for the same
article ID in successive editions. Cache failures do not change extraction results.

`useMapNavigation` owns stage state and delayed reveals; manual transitions and
unmount cancel both the scheduled animation frame and timer. `useMapHover` owns
the pointer preview. Neither hook changes the Paper camera.

Remaining migration work includes map workflow orchestration
in `App.jsx`, the two large canvas components, domain document types, and separating
the server-renderable shell from the browser-only map. Preserve the persistent
Paper canvas and its camera ownership while extracting those responsibilities;
do not replace one large component with one equally large hook.

## Readability guidelines

Use these file-length ranges as review signals, not minimum line quotas. Prefer
one coherent responsibility; a small complete module does not need padding, and
moving an oversized component unchanged into a hook does not resolve its coupling.

| Role | Typical lines |
| --- | ---: |
| React/Svelte/Vue component | 80–250 |
| Service | 100–300 |
| Repository | 80–250 |
| Adapter | 50–200 |
| Controller or route | 30–150 |
| Hook | 30–150 |
| Utility | 30–150 |
| Types/interfaces | 20–200 |
| Config | 20–150 |
| Test | 100–500 |

Map axes now follow a separate rendering boundary: `useMapAxes` subscribes to
camera updates and schedules work; `renderMapAxes` reads Paper coordinates;
horizontal and vertical adapters update SVG rails. The latter receive project
bounds explicitly and can be verified without a Paper canvas. Selection changes
only update active CSS classes. A bounded per-axis cache reuses the force layout
when projected positions and article IDs are unchanged. The scatter canvas's
article lookup is rebuilt only when the article array changes.
