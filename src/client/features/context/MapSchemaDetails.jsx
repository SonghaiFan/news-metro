"use client";
import { planFrames, planSpace } from "@/domain/mapPlans.js";
import { ROUTE_FINDER_DEFINITIONS } from "@/domain/routeFinders.js";

export function MapSchemaDetails({ plan, document, articles = [] }) {
  const space = planSpace(plan);
  const names = new Map(articles.map(({ id, title }) => [id, title]));
  const resolvedZoom = document?.frame?.resolution?.zoom;
  const resolutionLabel = space.resolution.kind === "fixed"
    ? `${space.resolution.zoom}×`
    : space.resolution.kind === "adaptive"
      ? Number.isFinite(resolvedZoom) ? `Adaptive → ${resolvedZoom}×` : "Adaptive preview"
      : "Current context";
  return <div className="schema-details">
    <p><strong>Context</strong> · Publication time →</p>
    <p>Y: {space.axes.y.kind === "none" ? "Flat timeline" : `${space.axes.y.upper || space.axes.y.entities?.[0] || "Topic"} ↔ ${space.axes.y.lower || space.axes.y.entities?.[1] || "Topic"}`}</p>
    <p>Resolution: {resolutionLabel} · {space.grouping.density} grouping</p>
    {planFrames(plan).map((frame) => {
      const compiled = document?.map?.frames.find(({ key }) => key === frame.key)?.document.frame;
      const ids = compiled?.scope.articleIds ?? frame.scope.articleIds;
      return <section key={frame.key} className="schema-frame-detail">
        <strong>{frame.title}</strong>
        <p>Scope: {frame.scope.kind === "semantic_positive" ? "Y ≥ 0" : frame.scope.kind === "semantic_negative" ? "Y < 0" : ids ? `${ids.length} selected articles` : "Current selection"}{compiled ? ` · ${compiled.stations.length} stations` : ""}</p>
        {frame.routes.map((route) => {
          const built = compiled?.tracks.find(({ key }) => key === route.key);
          return <p key={route.key}>{route.label} · {ROUTE_FINDER_DEFINITIONS.find(({ id }) => id === route.strategy.kind)?.label ?? route.strategy.kind} · {built ? `${built.stationIds.length} stops` : route.strategy.maxStops ? `up to ${route.strategy.maxStops} stops` : "automatic length"}{built && route.strategy.maxStops ? ` (limit ${route.strategy.maxStops})` : ""}</p>;
        })}
        {ids?.length ? <details><summary>Selected evidence ({ids.length})</summary><ul>{ids.map((id) => <li key={id}>{names.get(id) ?? id}</li>)}</ul></details> : null}
      </section>;
    })}
  </div>;
}
