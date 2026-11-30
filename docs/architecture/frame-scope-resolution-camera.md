# Frame, resolution, and camera contract

This note records the difficult Frame → Connect → Explore canvas work completed
on 4–5 September 2026. Keep these rules intact when changing map layout,
clustering, crop, zoom, or stage transitions.

## The model

A committed Frame has two independent properties:

1. **Scope** — the selected rectangle in map/project coordinates: x range and
   y range.
2. **Resolution** — the visual-collision scale used to decide article grouping,
   station topology, and short group connectors.

Connect is derived from that exact Frame. Explore is derived from Connect.
Connect and Explore may additionally have a viewing **camera**, but their camera
must never rewrite Frame scope or Frame resolution.

In compact form:

```text
Frame   = project-space scope + resolution + exact station topology
Connect = Frame + routes + ordinary camera
Explore = Connect + travel state + ordinary camera
```

## The two kinds of zoom

### Resolution zoom — Frame only

- Changes grouping/granularity.
- Recomputes visual collisions at the exact resolution, not only a rounded
  display bucket.
- Keeps station size visually constant.
- May animate the camera to retain a familiar zoom feeling, but it must
  reproject the same project-space scope throughout the gesture.
- Must not contain an independent Fit operation. A camera-only Fit changes
  apparent station distance without changing collision rules and breaks the
  relationship between groups and connectors.

### Normal zoom — Connect and Explore

- Changes only the Paper camera.
- Does not change Frame scope, Frame resolution, grouping, or station identity.
- Scales stations, group connectors, routes, badges, and typography together as
  one map object.

## Persistence rules

- `paper.view` and `metroflowView.js` are the single owners of camera state.
- D3 may render axes and distributions, but it must not maintain a second zoom.
- The committed scope is stored/restored in project coordinates. The compiled
  scope camera is an equivalent durable representation of those bounds.
- DOM crop percentages are only a UI projection. They depend on overlay size,
  panel placement, and viewport dimensions, so they are not the durable scope.
- On Frame return, reconstruct the crop from the committed scope camera, then
  project it into the current canvas. Never infer it from the outgoing Connect
  or Explore camera.
- If the crop overlay has not mounted when Paper initializes, project the saved
  normalized crop against the canvas temporarily. Missing overlay geometry does
  not mean a full-viewport crop.
- Manual Frame preview is authoritative for topology. Commit its exact visible
  stations, article membership, centers, and resolution. Do not ask the server
  to independently recluster the same manual preview.
- AI plans may retain compiler-owned topology because their generated tracks
  reference compiler station IDs.
- Existing route definitions are article-based. After a real Frame edit, resolve
  and crop them against the newly committed stations while preserving travel
  order.
- Callback identity changes during commit must not recreate the Paper renderer.
  Event callbacks used inside the long-lived canvas effect belong in refs.

## Why this was confusing

Several values looked like “zoom” but represented different concepts:

- Frame resolution used by collision grouping.
- Paper camera zoom used for visible spacing.
- A temporary visual-reference zoom used for station and route sizing.
- Auto-fit and responsive-fit calculations that also modified the camera.
- Crop percentages measured in a DOM overlay rather than map coordinates.

Partial fixes moved one value while leaving another behind. This produced the
same family of symptoms: long group connectors, overlapping circles that did
not form a group, different node sizes after committing, and a resized frame
returning as the full viewport.

The failure sequence was:

1. Frame and later stages recreated or interpreted the canvas differently.
2. Frame Fit changed apparent distances without changing resolution grouping.
3. Connect sized visuals from a camera reference instead of committed
   resolution.
4. The server reclustered a manual preview, so Frame and Connect could have
   different station counts at the same displayed resolution.
5. Starting a commit changed a callback identity and recreated the renderer,
   restoring the old resolution immediately before compilation.
6. On return, Paper initialized before the crop overlay ref existed; the missing
   overlay was treated as a full-viewport frame and overwrote the saved resize.
7. Reconstructing scope from the outgoing Connect camera allowed normal zoom or
   panel geometry to leak back into Frame.

The clean fix was to keep one persistent Paper surface while giving each state
one owner: project bounds own scope, resolution owns topology/base visual scale,
and the Paper camera owns later-stage viewing.

## Regression checklist

Always test the real browser flow, not only static code or a build:

1. Open a manual Frame and resize it substantially on all four sides.
2. Record its date/semantic ranges, included article count, station count,
   grouping percentage, and on-screen width/height.
3. Change resolution and verify the crop still selects the same project bounds.
4. Commit to Connect and verify station count and grouping topology are exact.
5. Create a route, reopen Frame, change scope/resolution, and recommit. Confirm
   the route is cropped rather than recreated and group connectors remain short.
6. In Connect, pan and normal-zoom several times, then return to Frame.
7. Verify Frame has the same project scope, aspect ratio, dimensions, resolution,
   article count, station count, and topology. Screen position may recenter.
8. Continue Connect → Explore and back; Explore camera changes must not alter
   Connect or Frame source state.
9. Test after a production rebuild/restart in a cache-fresh tab.

The final verification used a manually narrowed frame with 72 stories and 38
stations. Its crop measured `749.625 × 277.141 px` before commit and exactly
`749.625 × 277.141 px` after two normal zooms in Connect and a return to Frame.

## Relevant implementation

- `src/client/features/map/ArticleNodeCanvas.jsx` — stage derivation, committed
  Frame document, route preservation, and scope-camera handoff.
- `src/client/features/map/ArticleScatterCanvas.jsx` — Frame crop, resolution zoom,
  persistent Paper lifecycle, and scope restoration.
- `src/lib/map/frameCompiler.js` — exact manual preview topology commit.
- `src/lib/map/displayPath.js` — resolution-based world visual sizes.
- `src/lib/map/metroflowView.js` — single Paper camera and fixed Frame viewport.
