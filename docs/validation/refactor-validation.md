# Read / Explore refactor completion audit

The accepted ontology is Context = frame (the envelope of all scopes) + resolution level + semantic Y. Every scope stores article membership in that context and owns constrained routes. Combining incompatible contexts is outside this task.

| Requirement | Delivered behavior | Verification |
| --- | --- | --- |
| Keyword-first search | Reader supplies keywords and coverage comes from that search | Ordinary critical-minerals search exercised in the browser |
| Read during retrieval and planning | Article retrieval settles before grounded planning; Read remains available | Live search remained in Read through retrieval and AI proposals; service tests reject unsettled evidence |
| Two primary views | Read and Explore; Frame and Connect are Explore editors | Browser navigation inspected in both user paths |
| AI quick path | Evidence-grounded options include compiled maps and scope/route previews | Live query returned two executable options, each with two scopes and two routes |
| Manual path | Frame → Connect → presentation, using the same v4 contract and route API | Production browser confirmed canonical v4 request and frozen stations through route generation; dedicated integration test |
| Shared frame / multiple scopes | Overlaps retain identical station identities and geometry; routes stay inside their scope | Tests cover overlap, scope-boundary partitioning, caller intersections and rejection of incompatible documents |
| Editable proposals | Shared semantics/resolution, scope evidence and per-scope finders can be edited and rebuilt | Live two-scope map edited and rebuilt without discarding the other scope |
| Registered finders | Chronological, coverage path and drawn article order use a manifest and implementation registry | Tests cover exact drawing order, append, route ownership and escaped solver output |
| Lasso | Rectangle and concave polygon selection commit article membership | Live lasso commit/review previously exercised; concave/boundary geometry test |
| Headless access | HTTP and local stdio MCP dispatch to shared services | Production HTTP smoke checks; actual MCP startup, discovery and tool-call test |
| Swiss UI | White canvas, sans-serif hierarchy, black rules and restrained red navigation | Screenshots reviewed in Read and map/editor states |

Final automated checks: **25 tests passed**, production build passed, production server smoke verification passed, and `git diff --check` passed. The last production manual browser check ran in isolated headless Chromium because the Mac was locked; it did not change the user's open tab. Earlier live browser QA covered ordinary AI search, proposal opening, multi-scope editing, Read/map return, manual drawing and lasso behavior.

The MCP server is local and can be launched with `npm run mcp`. No remote deployment or incompatible-frame merge is part of this delivery. Changes remain in the working tree for review.


## Canvas editing follow-up

Multi-scope Frame and Connect now use the existing canvas interactions. Browser checks exercised switching scopes without creating a draft, lasso expansion of one scope with the other document unchanged, reopening a saved route and removing a stop, increasing the shared resolution by exactly 25 percent, generating a route in the second scope without changing the first, and clearing the shared semantic poles while retaining all three routes. Scope editing is also exposed as `POST /api/maps/scope` and `news_edit_scope`; MCP now discovers eleven tools. Automated regression tests cover frozen shared geometry, expansion into unassigned coverage, invalid partial-station selections, cropped routes, and replacing only the redrawn route.

Canvas scope creation was also verified in the browser: Viewpoints went from two to three scopes, Timeline from one to two; the prior scoped documents and shared geometry stayed identical. Draft cancellation made no graph change, and each new scope opened Connect with zero routes. Tests additionally cover duplicate keys, blank names, empty selections and the six-scope limit.

## Context editing follow-up

Rectangle and lasso share the same station-membership selection path. Their selection gesture disappears after use; a separate dashed envelope shows the union of all scopes. Discard restores the saved context and stays in the editor, retaining the camera. Context is locked in Connect.

`POST /api/maps/context` and `news_edit_context` share the context rebuild service. Resolution-only edits reuse stored semantic projections. Semantic edits remap stored coverage and rebuild grouping and the envelope; materialized scope membership remains fixed, including scopes originally selected by semantic sign. Tests cover these invariants, coverage completeness and route edits leaving the envelope unchanged. Production browser checks exercised discard, equivalent rectangle/lasso selection, resolution-only save, semantic remapping and the locked-context presentation.

The context panel now expresses the dependency hierarchy with three icons and a connecting line: Semantic Y positions articles, Frame contains scope selections, and Resolution groups articles into stations. The zoom-to-resolution switch defaults off and applies to both toolbar and wheel input. Production browser verification confirmed camera-only zoom leaves counts unchanged, switching off retains draft grouping, saving after mixed zoom modes stores exactly the intended resolution change, and semantic editing/discard remains in Context.

Follow-up verification measures rendered station diameters, not just counts: normal zoom grew the median circle from 14 to 18 pixels; enabling resolution adjustment caused no size jump; resolution zoom kept 18-pixel circles while grouping changed; normal zoom then grew them to 23 pixels and wheel zoom to 27 pixels. Resizing preserved size and grouping, and saving stored only the intended 25 percent resolution change with identical semantic projections. Controls are folded by default; facts sit outside the dependency chain. A batch text replacement changed visible story/stories wording to article/articles without renaming internal state or data identifiers.

## Scope and route managers

Scope and route rows share the same folded disclosure component. Frame supports adding, naming, reshaping and deleting scopes; Connect nests routes below a scope chooser, with Add route folded until requested, per-route stop editing/visibility/deletion, and scope-wide hide/show. The live browser flow renamed and deleted a scope, added its replacement, created a route there, switched scopes while checking independent visibility, edited stops and deleted a route without modifying the other scope. Service tests validate ownership cleanup, immutable retained geometry and rejection of deleting the final scope. Automated suite: 26 tests passed.

The simplified controls remove decorative tree lines and nested Add route disclosures. Browser checks verified direct scope selection, inline rename, keyboard menu dismissal, the always-visible resolution switch, and direct route stop editing. Both discovered automatic finders were executed and verified in their scoped API requests and compiled documents. An additional mocked capability definition appeared automatically in the chooser, demonstrating that the UI does not hard-code finder options.
