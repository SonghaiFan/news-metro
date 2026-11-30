"use client";
import { useEffect, useRef, useState } from "react";
import { normalizeMapPlan, toMultiFramePlan } from "@/domain/mapPlans.js";
import { ROUTE_FINDER_DEFINITIONS } from "@/domain/routeFinders.js";

/** Edits the same serialized contract accepted by the headless compiler. */
export function MapSchemaEditor({ plan, articles, initialSection = "frame", onApply, onClose }) {
  const [draft, setDraft] = useState(() => structuredClone(toMultiFramePlan(plan)));
  const [section, setSection] = useState(initialSection);
  const [selectedKey, setSelectedKey] = useState(draft.frames[0].key);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  const frame = draft.frames.find(({ key }) => key === selectedKey) ?? draft.frames[0];
  const changeFrame = (patch) => setDraft((current) => ({ ...current, frames: current.frames.map((item) => item.key === frame.key ? { ...item, ...patch } : item) }));
  const changeSpace = (patch) => setDraft((current) => ({ ...current, space: { ...current.space, ...patch } }));
  const changeY = (patch) => changeSpace({ axes: { ...draft.space.axes, y: { ...draft.space.axes.y, ...patch } } });
  const changeRoute = (index, patch) => changeFrame({ routes: frame.routes.map((route, i) => i === index ? { ...route, ...patch } : route) });
  return <dialog ref={dialog} className="schema-editor" aria-labelledby="schema-editor-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form aria-busy={busy} onSubmit={async (event) => { event.preventDefault(); if (busy) return; setError(null); setBusy(true); try { await onApply(normalizeMapPlan(draft)); } catch (reason) { setError(reason.message); } finally { setBusy(false); } }}>
      <header><div><span className="schema-eyebrow">Explore / Edit</span><h2 id="schema-editor-title">Edit map schema</h2></div><button type="button" disabled={busy} onClick={onClose}>Close</button></header>
      <div className="schema-editor-nav" role="group" aria-label="Schema editor">
        <button type="button" aria-pressed={section === "frame"} onClick={() => setSection("frame")}>Context</button>
        <button type="button" aria-pressed={section === "connect"} onClick={() => setSection("connect")}>Connect</button>
      </div>
      <label>Map title<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      {section === "frame" ? <fieldset><legend>Context · semantics & resolution</legend>
        <label>Y axis<select value={draft.space.axes.y.kind} onChange={(event) => changeY({ kind: event.target.value })}>
          <option value="none">Flat timeline</option><option value="semantic_position">Topic position</option><option value="semantic_contrast">Semantic contrast</option><option value="entity_contrast">Two entities</option>
        </select></label>
        {draft.space.axes.y.kind === "semantic_contrast" ? <div className="schema-field-pair">
          <label>Above<input value={draft.space.axes.y.upper} onChange={(event) => changeY({ upper: event.target.value })} /></label>
          <label>Below<input value={draft.space.axes.y.lower} onChange={(event) => changeY({ lower: event.target.value })} /></label></div> : null}
        {draft.space.axes.y.kind === "entity_contrast" ? <label>Entities (separated by comma)<input value={draft.space.axes.y.entities.join(",")} onChange={(event) => changeY({ entities: event.target.value.split(",") })} /></label> : null}
        <div className="schema-field-pair"><label>Resolution<input type="number" min="0.1" max="12" step="0.1" value={draft.space.resolution.zoom ?? 1} onChange={(event) => changeSpace({ resolution: { kind: "fixed", zoom: Number(event.target.value) } })} /></label>
          <label>Grouping<select value={draft.space.grouping.density} onChange={(event) => changeSpace({ grouping: { ...draft.space.grouping, density: event.target.value } })}>{["compact", "balanced", "spacious"].map((density) => <option key={density}>{density}</option>)}</select></label></div>
      </fieldset> : null}
      <div className="schema-frame-picker"><label>Scope<select value={frame.key} onChange={(event) => setSelectedKey(event.target.value)}>{draft.frames.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}</select></label>
        <button type="button" disabled={draft.frames.length >= 6} onClick={() => { const key = `frame-${Date.now()}`; setDraft({ ...draft, frames: [...draft.frames, { key, title: "New scope", scope: { kind: "current_frame" }, routes: [] }] }); setSelectedKey(key); }}>Add scope</button>
        <button type="button" disabled={draft.frames.length === 1} onClick={() => { setDraft({ ...draft, frames: draft.frames.filter(({ key }) => key !== frame.key) }); setSelectedKey(draft.frames.find(({ key }) => key !== frame.key).key); }}>Remove</button>
      </div>
      {section === "frame" ? <fieldset><legend>Scope boundary</legend>
        <label>Scope name<input value={frame.title} onChange={(event) => changeFrame({ title: event.target.value })} /></label>
        <label>Selection<select value={frame.scope.kind} onChange={(event) => changeFrame({ scope: event.target.value === "article_ids" ? { kind: "article_ids", articleIds: articles.map(({ id }) => id) } : { kind: event.target.value } })}>
          <option value="current_frame">All coverage</option><option value="article_ids">Selected articles</option><option value="semantic_positive">Above zero (Y ≥ 0)</option><option value="semantic_negative">Below zero (Y &lt; 0)</option>
        </select></label>
        {frame.scope.kind === "article_ids" ? <div className="schema-evidence-list" role="group" aria-label="Scope evidence">{articles.map((article) => <label key={article.id}><input type="checkbox" checked={frame.scope.articleIds.includes(article.id)} onChange={(event) => changeFrame({ scope: { kind: "article_ids", articleIds: event.target.checked ? [...frame.scope.articleIds, article.id] : frame.scope.articleIds.filter((id) => id !== article.id) } })} />{article.title}</label>)}</div> : null}
      </fieldset> : <fieldset><legend>Routes inside {frame.title}</legend>
        <p>Each finder runs only on the stations inside this scope of the context.</p>
        {frame.routes.map((route, index) => <div className="schema-route-editor" key={route.key}>
          <label>Route name<input value={route.label} onChange={(event) => changeRoute(index, { label: event.target.value })} /></label>
          <label>Stations to visit<select value={route.select.kind} onChange={(event) => changeRoute(index, { select: { kind: event.target.value, entities: route.select.entities ?? [], articleIds: event.target.value === "article_ids" ? (frame.scope.articleIds ?? articles.map(({ id }) => id)) : [] } })}>
            <option value="all">All in this scope</option><option value="article_ids">Selected evidence</option><option value="semantic_positive">Above zero</option><option value="semantic_negative">Below zero</option><option value="mentions_entities">Mentions entities</option>
          </select></label>
          {route.select.kind === "mentions_entities" ? <label>Route entities (comma separated)<input value={route.select.entities.join(",")} onChange={(event) => changeRoute(index, { select: { ...route.select, entities: event.target.value.split(",") } })} /></label> : null}
          {route.select.kind === "article_ids" ? <details><summary>Route evidence ({route.select.articleIds.length})</summary><div className="schema-evidence-list">{articles.filter(({ id }) => !frame.scope.articleIds || frame.scope.articleIds.includes(id)).map((article) => <label key={article.id}><input type="checkbox" checked={route.select.articleIds.includes(article.id)} onChange={(event) => changeRoute(index, { select: { ...route.select, articleIds: event.target.checked ? [...route.select.articleIds, article.id] : route.select.articleIds.filter((id) => id !== article.id) } })} />{article.title}</label>)}</div></details> : null}
          <label>Route finder<select value={route.strategy.kind} onChange={(event) => changeRoute(index, { strategy: { ...route.strategy, kind: event.target.value } })}>{ROUTE_FINDER_DEFINITIONS.map((finder) => <option key={finder.id} value={finder.id} disabled={finder.id === "article_order" && route.select.kind !== "article_ids"}>{finder.label}</option>)}</select></label>
          <div className="schema-field-pair"><label>Maximum stops (0 = auto)<input type="number" min="0" max="40" value={route.strategy.maxStops} onChange={(event) => changeRoute(index, { strategy: { ...route.strategy, maxStops: Number(event.target.value) } })} /></label>
          <label>Direction<select value={route.strategy.direction} onChange={(event) => changeRoute(index, { strategy: { ...route.strategy, direction: event.target.value } })}><option value="ascending">{route.strategy.kind === "article_order" ? "Drawn order" : "Earlier → later"}</option><option value="descending">{route.strategy.kind === "article_order" ? "Reverse drawn order" : "Later → earlier"}</option></select></label></div>
          <button type="button" onClick={() => changeFrame({ routes: frame.routes.filter((_, i) => i !== index) })}>Remove route</button>
        </div>)}
        <button type="button" disabled={frame.routes.length >= 6} onClick={() => changeFrame({ routes: [...frame.routes, { key: `route-${Date.now()}`, label: "New route", select: { kind: "all", entities: [], articleIds: [] }, strategy: { kind: "coverage_path", direction: "ascending", maxStops: 8 } }] })}>Add route</button>
      </fieldset>}
      {error ? <p role="alert">{error}</p> : null}
      <footer><p>All scopes share the same semantics and resolution. Rebuild regenerates their routes.</p><button type="submit" disabled={busy}>{busy ? "Rebuilding…" : "Rebuild map →"}</button></footer>
    </form>
  </dialog>;
}
