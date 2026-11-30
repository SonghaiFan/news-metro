# Interface conventions

Apple Human Interface Guidelines inform interaction, hierarchy, and progressive
disclosure. The visual language is editorial: newspaper typography, white paper,
fine rules, and restrained controls. Read keeps its original magazine layout.

- Read and Explore are primary destinations. Creating or editing a map adds the
  temporary `Edit.Context` / `Edit.Routes` control between Read and Explore.
  The navigation expands symmetrically from its center. Its disclosure switches
  editors; Routes requires a saved context. Explore requires saved routes.
- The editor never changes the ontology: Context is semantic Y, scopes inside one
  frame, and resolution. Routes belong to one scope and use registered finders.
- The compact article inspector reuses `ArticleCard` from the magazine, including
  its typography, square thumbnail, and relation indicators. Inspectors share
  `InspectorPanel`, its disclosure, scrolling body, motion, and footer. The left
  inspector summarizes previous steps and links back; the right holds current
  actions and advances the workflow. Explore returns to Read / Map options.
  Read always offers the existing schema suggestions alongside a return action;
  choosing another schema recompiles the same coverage. A failed replacement
  returns to the options with the previous map intact.
- Scopes and routes use the same directly selectable rows and secondary menus.
  Resolution shows a compact summary and reveals its slider on click or resolution
  adjustment. Article selection uses the same blue accent as tools.
- Context resolution has a logarithmic slider (more grouped → more detail) that
  leaves the camera still. The map toolbar owns the persistent resolution-zoom
  switch; holding Option on macOS or Alt on Windows enables it temporarily.
  Ordinary zoom changes only the camera. Resolution zoom changes camera and
  resolution by the same ratio, keeping the current node size constant, including
  at zoom limits. Routes and Explore keep the committed resolution fixed.
- Read retains the existing twelve-column magazine grid, story spans, headline
  hierarchy, image placement, and responsive container rules. Both Read and the
  map use the full workspace; inspectors never reserve gutters or move content.
- Map inspectors are visible floating cards, aligned to the bottom edges. They
  sit flush with their assigned viewport edge and have no separate handles,
  hover activation, or pin state. The previous-step
  summary sits left and current controls sit right. On narrow screens they stack
  as floating cards. Their responsive width stays between 264px and 320px, with
  compact section and footer spacing. Saved Context and Routes appear as dense journey rows, with
  the step facts and edit action kept together instead of split across footers.
  Selecting another article updates the mounted preview card without replaying
  the inspector's entrance motion.
- Read itself is the loading surface: the magazine starts with placeholder blocks
  and fills with articles. A bottom-center control reports article progress, then
  preparation of map options. Once options are ready it moves to the bottom right;
  clicking opens the chooser. This is the only inspector using a compact popover.
  Loading and readiness never resize the document or the Paper canvas.
  Existing maps expose one return or continue action at the top of this chooser;
  its footer offers Build it yourself only before a map exists.
- Read uses two purpose-built panels with shared typography and rules but separate
  behavior. `ReadPanel` owns one persistent `ArticleFeedView` with three sizes:
  its compact state is only a Read shortcut, opening it reveals the same feed as a
  condensed map-side edition, and Read expands that same mounted feed to the full
  magazine. Its container changes real width so the feed's responsive rules
  reflow the edition; it does not use layout scaling, which would distort type.
  Selecting an article never changes this panel. Hovering a map node shows a
  temporary version of the magazine's compact article card beside the pointer.
  `ReadStageDock` owns article-fetch progress, AI planning, map-build
  progress, readiness, and the map chooser. Choosing a suggested map keeps Read
  visible while the map compiles behind it, then opens the completed Explore view.
- A completed suggested map is cached in versioned local storage by its exact
  plan and article-ID set. Reopening Timeline, Viewpoints, or another unchanged
  schema restores its FrameDocument and frame summary locally without calling
  the compiler. Article body hydration and camera zoom do not invalidate it;
  a saved context or route change that alters the document removes that snapshot.
- Navigation, search, home, Context, Routes, scope rows, route rows, and map options
  are styled with Tailwind directly in their components. Shared text/button roles
  in `lib/uiClasses.js` contain complete Tailwind utility strings, not CSS aliases.
- Change component layout in its JSX `className`; change repeated control styles
  in `uiClasses.js`; change palette/font tokens in `interface.css` and the mappings
  in `tailwind.css`. Avoid adding selector overrides for migrated components.
- `tailwind.css` deliberately omits Preflight to preserve the magazine. Its
  documented `important` import lets explicit JSX utilities win over the legacy
  renderer CSS. Dynamic canvas/menu geometry and the existing magazine layout
  remain in CSS or measured inline styles. Remaining legacy surfaces migrate
  when edited; this is not a claim that the whole renderer is utility-based.
- Global CSS has explicit ownership: `interface.css` contains tokens and base
  compatibility, `edition.css` owns the newspaper and article reader,
  `canvas-editorial.css` owns shared canvas/editorial geometry, and
  `map-workspace.css` owns axes, routes, Paper overlays and inspector placement.
- Keyboard focus is visible; menus dismiss with Escape and outside clicks.
  Native dialogs retain their focus handling. Motion and transparency preferences
  have fallbacks; touch controls use larger targets.
- Stations have an explicit white default fill. Connector covers and borders
  inherit the station fill and stroke, so selected or themed connected stations
  read as one shape.

References:
- https://developer.apple.com/design/human-interface-guidelines/
- https://developer.apple.com/design/human-interface-guidelines/layout
- https://developer.apple.com/design/human-interface-guidelines/toolbars
- https://developer.apple.com/design/human-interface-guidelines/buttons
- https://tailwindcss.com/docs/styling-with-utility-classes
