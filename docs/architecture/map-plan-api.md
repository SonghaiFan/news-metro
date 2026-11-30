# News Metro: one headless system, two views

The reader owns the keywords. Search returns news previews, then article bodies load concurrently. **Read** remains usable throughout retrieval and schema generation. Once coverage settles, the planner reads the fetched bodies and proposes evidence-grounded map schemas. Opening an option presents the exact graph validated by the planner; it does not repeat the search or compilation.

**Explore** is the visual presentation and editing workspace. Context and Connect are its editors, not top-level stages. The manual path is Read → Explore / Context → Explore / Connect → presentation. Reviewing Read or opening an editor preserves the committed graph. Schema rebuilds replace it only after compilation succeeds.

Edit context and Edit routes enter the canvas for multi-scope maps too. The Editing picker selects a scope. **+ New scope** starts a named draft directly on the canvas, with lasso active and no stations selected. Rectangle can also define its membership. Create scope saves it and opens Connect for that scope; Cancel new scope leaves the existing map unchanged. Creation is available on single-scope maps too, up to six scopes. Rectangle and lasso commit complete stations from the frozen shared frame; other scopes stay unchanged. In Connect, drawing and registered finders target that scope, while other stations remain visible as context. Redraw opens a saved route with its stops selected; removing or adding stops replaces just that route. The advanced schema form remains optional.

The Reshape the context panel has folded Semantic Y, Frame/scopes and Resolution controls. A separate facts block explains both axes, scope and article counts, and grouping in plain language. Semantic Edit and the All scopes choice expose shared context editing. The Zoom to adjust resolution switch defaults off: toolbar and wheel zoom scale the map, including its nodes, without regrouping. Turning it on enables shared resolution adjustment at the current displayed node size; turning it off preserves the current grouping and resumes ordinary scaling. Station geometry uses `MINOR_RADIUS / resolutionZoom` in map units, matching the collision threshold. Scaling camera and resolution together holds the current screen radius constant without a mode-switch jump. Camera-only zoom and responsive resizing never overwrite resolution. Opening or switching scopes does not create a draft. Discard restores the saved context in place and remains in the editor. Lock context & connect commits it before route editing.

Archetypes remain few-shot planning examples, not a closed set of outputs. Every visible map proposal is grounded in the reader's loaded coverage.

## Ontology

**Context = frame (all scopes) + resolution level + semantic Y.** A scope stores article membership. Rectangle and lasso are equivalent ways to select that membership. The frame is the derived outer envelope enclosing articles in every scope; it is not a draggable selection rectangle. Context is locked while connecting routes.

| Object | Owns |
| --- | --- |
| Coverage | User keywords, time window, fetched articles and retrieval failures |
| Map schema | A visual thesis, one context, one or more scopes |
| Context | Publication-time X, semantic Y, resolution and grouping, plus the envelope of its scopes |
| Frame | Derived envelope enclosing the union of scoped articles |
| Scope (`frames[]`) | Stored article membership and route definitions constrained to it |
| Route | Evidence selection and a registered route finder with parameters |
| Compiled map | Frozen station geometry, scoped subsets and their routes |
| Presentation | Camera, labels and route visibility; zoom does not redefine resolution |

Changing semantic Y remaps the stored articles, rebuilds grouping and derives a new envelope while retaining scope membership and resolution. Changing scope membership or resolution preserves the stored semantic positions. Connect changes routes on the locked context. Scopes may overlap; shared articles retain identical station identities and positions. Collision groups split at scope membership boundaries so unselected articles cannot enter a route through a compound station.

The v4 wire fields remain `space` for shared context settings and `frames` for scopes for compatibility. Different map options can propose different contexts; merging incompatible contexts remains outside this implementation.

## MapPlanSpec v4

```json
{
  "schemaVersion": 4,
  "kind": "map_plan",
  "title": "Viewpoints",
  "summary": "Explore the two numerical halves of a semantic contrast.",
  "coverage": { "queries": ["energy policy"], "windowDays": 30, "maxArticles": 24 },
  "space": {
    "axes": {
      "x": { "kind": "published_time", "direction": "ascending" },
      "y": { "kind": "semantic_contrast", "upper": "Industrial investment", "lower": "Environmental costs" }
    },
    "resolution": { "kind": "fixed", "zoom": 1.5 },
    "grouping": { "kind": "visual_collision", "density": "balanced", "preserveConnections": true }
  },
  "frames": [
    {
      "key": "investment",
      "title": "Above zero",
      "scope": { "kind": "semantic_positive" },
      "routes": [{ "key": "evidence", "label": "Investment reporting", "select": { "kind": "all" }, "strategy": { "kind": "coverage_path", "direction": "ascending", "maxStops": 8 } }]
    },
    {
      "key": "costs",
      "title": "Below zero",
      "scope": { "kind": "semantic_negative" },
      "routes": [{ "key": "evidence", "label": "Cost reporting", "select": { "kind": "all" }, "strategy": { "kind": "chronological", "direction": "ascending", "maxStops": 8 } }]
    }
  ]
}
```

Semantic signs are embedding positions, not verified factual camps. The compiler resolves actual signs before running finders. For curated evidence, use `scope: {kind: "article_ids", articleIds: [...]}`. Rectangle and lasso tools also commit explicit article membership. `current_frame` resolves against an optional caller constraint or all supplied coverage. No compiler operation widens an explicit caller scope.

Limits: 1–6 frames, 0–6 routes per frame, 0–40 stops per route, 1–3 coverage queries, 2–80 articles. Legacy v2/v3 single-frame plans remain accepted. `toMultiFramePlan` migrates them explicitly; both new AI output and manual Frame requests use v4. Discovery returns the canonical v4 JSON Schema.

## Shared operations

| HTTP | Purpose |
| --- | --- |
| `POST /api/articles/search` | `{query, windowDays?, maxArticles?}` → previews |
| `POST /api/articles/content` | `{article}` → readable body or unavailable status |
| `POST /api/coverage/gather` | `{coverage}` → search + hydrate, deduplicate and report failures |
| `POST /api/plans/suggest` | `{keywords, articles, coverage?}` → grounded schemas, previews and compiled documents |
| `POST /api/map-plans/validate` | `{plan}` → validated schema |
| `POST /api/map-plans/compile` | `{plan, articles, context?}` → compiled map |
| `POST /api/frames/routes` | `{document, articles, routes, frameKey?, append?}` → revised routes on frozen stations |
| `POST /api/maps/scope` | `{document, frameKey, articleIds?, create?, remove?, title?}` → create, rename, reshape or delete a scope on frozen shared stations |
| `POST /api/maps/context` | `{document, articles, resolutionZoom?, semantic?}` → rebuild context, retaining stored scope membership; resolution-only edits reuse stored semantics |
| `POST /api/maps/generate` | `{keywords, windowDays?, maxArticles?}` → fetched coverage and validated graph options |
| `GET /api/map-capabilities` | Ontology, JSON Schema, route finder manifest and examples |

`context.scopeArticleIds` is an optional membership constraint. `context.resolutionZoom` supplies a `current_frame` resolution; `context.camera.zoom` never changes grouping. Compiler article inputs use only `id`, `timestamp`, `title`, `embeddingText`, `semanticY`. Suggestion inputs additionally carry fetched article bodies. The UI waits for all retrieval jobs to settle and excludes unavailable bodies from AI evidence. Stale suggestion results are ignored after a new search.

`frame.envelope` stores the derived project-space bounds of all scoped articles and stations. `POST /api/maps/context` requires the stored shared coverage, including unassigned articles, so a later scope can still expand into that context.

The compiled response retains a compatibility `frame` for the canvas and an authoritative `map.frames[]`, each with `{key,title,document}`. `map.sharedFrame` retains the complete projected frame, including articles outside the current scopes, so a canvas selection can expand into that context. Combined tracks carry `sourceFrameKey` and `sourceFrameId`. A route operation on multiple frames requires `frameKey`; the other frames and all frozen geometry stay unchanged. `append: true` adds routes instead of replacing that frame's route set. `replaceKey` with `append: true` atomically redraws exactly one existing route, retaining the others. The schema and graph are updated together. Manual framing commits the exact approved preview stations into both the presentation frame and its authoritative scoped document before route generation. Composition rejects mismatched semantics, resolution, or conflicting overlap geometry; it cannot merge independent frames.

## Route finder modules

- `chronological`: selected stations in publication order.
- `coverage_path` (v2): embedding-based representative path inside the selected frame. Neighbouring stops must reach the inferred coherence floor; a three-stop window, whose score already includes a discount for sharp turns, must reach 0.7 of it.
- `article_order`: exact supplied article order, retaining the first visit to each station. Manual drawing uses this through the same route API.

To add an algorithm, add its stable identifier and public description in `src/domain/routeFinders.js`, then register its implementation in `src/server/route-finders.mjs`. Validation, discovery and the schema editor consume that manifest. The runner supplies only eligible stations, evidence, selector and strategy, then checks returned station IDs for scope escape and duplicates. No algorithm controls the camera or reclusters a frame.

## Grounded planning

The planner receives loaded bodies and an enum of real article IDs. It chooses axes, scope, resolution and frame-owned routes. Every proposal is normalized and compiled before display. Unsupported IDs and unbuildable routes are rejected; a bounded correction pass receives compiler feedback if no option succeeds. The reader can build manually while AI runs or if the provider fails. This is an explicit retrieval → evidence → schema → compile pipeline; it does not require a graph orchestration dependency or expose private model reasoning.

### Follow-up search and hiding

The planner may call `search_news` (at most three times per run, eight readable articles each, inside the reader's time window) when the coverage is missing part of the story, and `hide_articles` for off-topic, duplicate or thin articles. The reader's keywords never change. The server checks every hide: thin needs under 600 characters, a duplicate must repeat a named visible article, an article titled with the search cannot be off topic, off-topic hides stop at a fifth and all hides at a third of the reader's articles. Results carry `curation: {added, hidden, searches}`. Read lists both and can restore any hidden article; `keepArticleIds` stops a later run hiding it again. Nothing is hidden once the reader has started a map.

## Local MCP server

Run independently of Next.js:

```sh
npm run mcp
```

A local MCP client can launch it directly:

```json
{
  "mcpServers": {
    "news_metro": {
      "command": "node",
      "args": ["--env-file-if-exists=.env", "scripts/news-map-mcp.mjs"],
      "cwd": "/absolute/path/to/news_metro"
    }
  }
}
```

Tools: `news_capabilities`, `news_search`, `news_fetch`, `news_gather`, `news_suggest_schemas`, `news_validate_schema`, `news_compile_map`, `news_generate_routes`, `news_edit_scope`, `news_edit_context`, `news_generate_map`.

The official MCP SDK supplies stdio transport. All tools dispatch to `src/server/map-service.mjs` and the same services used by HTTP. The existing server-side `OPENAI_API_KEY` is reused for semantic projection, coverage paths and suggestions. No credential is sent to the browser. Diagnostics use stderr so stdout remains valid MCP messages. This adds a local stdio server; it does not publish a remote MCP endpoint.

## Verification

```sh
npm test
npm run build
npm run verify:server
```

Tests cover intersected scopes, overlapping frames, scope-boundary station splitting, independent frame route editing, drawn order, grounding in loaded bodies without re-search, frozen topology, lasso geometry, and real MCP discovery/tool calls.

To create a scope through HTTP or `news_edit_scope`, supply `create: true`, a new `frameKey`, a non-empty `title`, and complete-station `articleIds`. Creation reuses the shared frame without reprojecting or changing existing scopes. Duplicate keys, partial stations, empty selections and a seventh scope are rejected.

## Scope and route management

Frame uses a folded scope manager: add a scope, expand one to rename it, select it for canvas reshaping, or delete it with its routes. Deletion keeps at least one scope; retained scopes and shared geometry stay unchanged. HTTP `/api/maps/scope` and MCP `news_edit_scope` accept `title` without article IDs for rename, and `remove: true` for deletion.

Connect chooses one scope and nests collapsed route items beneath it, using the same disclosure pattern. Add route contains Find and Draw; each route expands to Edit stops, Hide/Show and Delete. A scope-wide control hides or shows all its routes. Visibility is presentation state and survives adding or editing routes; deletion updates the authoritative schema and scoped documents.

## Direct controls and finder discovery

Context uses direct scope selection. Rename and delete live in the row's More menu; renaming is inline and supports Enter/Escape. Resolution is an always-visible switch. Routes use the same direct-selection/More-menu pattern.

Connect fetches `GET /api/map-capabilities` and lists finder definitions with `input: "scope"`. Each definition provides `id`, `label`, `description`, `version`, optional `default: true`, and `defaults` for strategy settings. Find route sends the chosen identifier and defaults to the existing frozen-scope route endpoint. Modules with `input: "ordered_articles"` use the separate drawing interaction. Adding a finder to the domain manifest and server implementation registry exposes it in the UI without adding another UI option or branch. Current automatic choices are Publication order and Coverage path. Capability failures show retry while manual drawing remains available.
