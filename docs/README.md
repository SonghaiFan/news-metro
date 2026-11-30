# Project guide

This directory is the starting point for understanding the repository without
reading application code first.

## Architecture

- [System overview](architecture/overview.md) explains the product flow,
  runtime boundaries, rendering ownership, and HTTP surface.
- [Map Plan API](architecture/map-plan-api.md) defines the shared map-plan and
  frame-document contracts used by the UI, API, and MCP server.
- [Frame, resolution, and camera](architecture/frame-scope-resolution-camera.md)
  records the invariants for the map workspace.

## Product

- [Interface conventions](product/interface-design.md) records interaction and
  visual decisions for Read, Context, Routes, and Explore.

## Validation

- [Refactor validation](validation/refactor-validation.md) is the historical
  verification record for major workflow changes.

## Repository map

```text
app/                 Next.js routes, layouts, and API route adapters
src/client/app/      Browser application composition and feature orchestration
src/client/features/ Product modules: search, read, context, routes, and map
src/client/shared/   Cross-feature interface primitives and feedback
src/lib/      Client utilities grouped by articles, coverage, read, context,
                     map, plans, workflow, and shared UI concerns
src/metroflow/Paper.js map engine and editing kernel
src/client/styles/   Global tokens plus editorial and canvas styles
src/domain/          Framework-independent map-plan and frame rules
src/server/          Coverage retrieval, extraction, AI, and route services
tests/               Node integration and domain regression tests
scripts/             Local verification and MCP entry points
public/              Brand and editorial image assets
docs/                Architecture, product decisions, and validation records
```

`src/client`, `src/domain`, and `src/server` form the runtime boundary. The
client and server may both depend on `src/domain`; the domain must not depend on
either runtime. Within the client, a feature may use `shared`, `lib`, and
`metroflow`, but shared modules must not import product features.

Within `src/lib`, keep a module in the narrowest responsibility folder:
`articles` for article presentation data, `coverage` for search and retrieval
state, `read` for editorial layouts, `context` for frame configuration, `map`
for projection and rendering data, `plans` for saved-plan state, `workflow` for
stage logic, and `shared` for generic UI utilities. Cross-folder client imports
use the `@/lib/...` alias; same-folder helpers may use a relative import.
