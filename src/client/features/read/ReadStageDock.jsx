"use client";
import { InspectorPanel, InspectorFooter } from "@/client/shared/InspectorPanel";
import { MapSchemaDetails } from "@/client/features/context/MapSchemaDetails";
import { MapSchemaPreview } from "@/features/map/components/MapSchemaPreview";
import { useAgentActivityAutoScroll } from "@/features/map/hooks/useAgentActivityAutoScroll";
import { planFrames } from "@/domain/mapPlans.js";
import { LEAD, NOTE, OPTION_ROW } from "@/components/ui";

function ReadSchemaOption({ articles, currentPresetKey, disabled, frameLocked, onPreset,
  preset, previewByPresetKey }) {
  const scopeCount = planFrames(preset.plan).length;
  return <section className="read-schema-option border-t border-line">
    <button type="button"
      className="grid w-full grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-4 border-0 bg-transparent px-0 py-4 text-left text-ink transition-colors enabled:hover:text-accent-deep disabled:opacity-40"
      disabled={disabled} onClick={() => onPreset(preset)}>
      <MapSchemaPreview articles={articles} document={preset.document} name={preset.name} />
      <span className="min-w-0 self-start">
        <strong className="block text-sm leading-snug font-semibold">{preset.name}{currentPresetKey === preset.key && frameLocked
          ? <span className="ml-2 text-[11px] font-normal text-muted">Current</span> : null}</strong>
        <small className="mt-1.5 block text-xs leading-relaxed text-muted">{preset.summary}</small>
        <small className="mt-2 block text-[11px] leading-normal text-muted">{scopeCount} {scopeCount === 1 ? "scope" : "scopes"}{preset.preview
          ? ` · ${preset.preview.routeCount} routes · ${preset.preview.stationCount} stations` : ""}</small>
      </span>
      <span className="self-center text-sm" aria-hidden="true">→</span>
    </button>
    <details className="schema-preview"><summary>Preview schema</summary><MapSchemaDetails plan={preset.plan} document={preset.document} articles={articles} /></details>
    {previewByPresetKey?.[preset.key] ? <details className="schema-preview">
      <summary>Preview saved image</summary>
      <img className="mt-2 aspect-video w-full border border-line bg-white object-contain" src={previewByPresetKey[preset.key]} alt={`Saved map image for ${preset.name}`} />
    </details> : null}
  </section>;
}

const HIDDEN_REASON = { off_topic: "Off topic", duplicate: "Repeats another article", too_thin: "Too little content" };

function CurationSummary({ curation, onRestoreArticle }) {
  const { added = [], hidden = [] } = curation ?? {};
  if (!added.length && !hidden.length) return null;
  return <details className="schema-preview mt-3">
    <summary>{[added.length && `AI added ${added.length}`, hidden.length && `${added.length ? "hid" : "AI hid"} ${hidden.length}`].filter(Boolean).join(" · ")}</summary>
    {added.length ? <><p className={`${NOTE} mt-2 mb-1 font-semibold`}>Added</p><ul className="m-0 list-none space-y-1 p-0">
      {added.map(({ id, title }) => <li key={id} className="text-xs leading-snug text-ink">{title}</li>)}
    </ul></> : null}
    {hidden.length ? <><p className={`${NOTE} mt-3 mb-1 font-semibold`}>Hidden</p><ul className="m-0 list-none space-y-2 p-0">
      {hidden.map(({ article, reason, explanation }) => <li key={article.id} className="flex items-start justify-between gap-3 text-xs leading-snug text-ink">
        <span>{article.title}<span className="block text-muted">{HIDDEN_REASON[reason] ?? "Hidden"}{explanation ? ` · ${explanation}` : ""}</span></span>
        <button type="button" className="schema-text-button shrink-0" onClick={() => onRestoreArticle(article.id)} aria-label={`Restore ${article.title}`}>Restore</button>
      </li>)}
    </ul></> : null}
  </details>;
}

function ReadStageContent({ catalog, articles, coverage, curation, onRestoreArticle, gateReason, frameLocked, busy,
  thinking, suggestionError, currentPresetKey, previewByPresetKey, onRetry, onPreset }) {
  const disabled = !coverage.ready || busy;
  return <div className="read-stage-options px-4" aria-labelledby="read-stage-title">
    <h2 id="read-stage-title" className="sr-only">{!coverage.ready ? "Read while articles arrive" : thinking ? "Finding ways to see the news" : "Choose a visual reading"}</h2>
    <p className={`${LEAD} mt-2`} role="status">{!coverage.ready ? gateReason : thinking
      ? "AI is reviewing the article index, reading relevant evidence, and checking possible maps. Keep reading, or start building your own."
      : "Each schema uses evidence from these articles. Preview its scopes and routes, then open the map."}</p>
    {suggestionError ? <div className="mt-3" role="alert"><p className={NOTE}>{suggestionError.message}</p><button className="schema-text-button" disabled={thinking} onClick={onRetry}>Retry suggestions</button></div> : null}
    <CurationSummary curation={curation} onRestoreArticle={onRestoreArticle} />
    <div className="mt-3">
      {(catalog?.all ?? []).map((preset) => <ReadSchemaOption key={preset.key}
        articles={articles} currentPresetKey={currentPresetKey} disabled={disabled}
        frameLocked={frameLocked} onPreset={onPreset} preset={preset}
        previewByPresetKey={previewByPresetKey} />)}
    </div>
    </div>;
}

function ReadStageFooter({ frameLocked, contextDraft, busy, coverage, gateReason, onScratch }) {
  if (frameLocked || contextDraft) return null;
  const disabled = !coverage.ready || busy;
  return <InspectorFooter>
      <button type="button" className={OPTION_ROW} disabled={disabled} title={disabled ? gateReason : undefined} onClick={onScratch}>
        <span><strong className="block text-[0.8rem]">Build it yourself</strong><small className="mt-1 block text-[0.68rem] text-muted">Define a context, connect its stations, then present your map.</small></span><span aria-hidden="true">→</span>
      </button>
  </InspectorFooter>;
}

function AgentActivityTrace({ activities }) {
  const activityListRef = useAgentActivityAutoScroll(activities);
  if (!activities?.length) return null;
  return <ol ref={activityListRef} className="mt-2 max-h-40 space-y-1 overflow-y-auto border-t border-line pt-2 text-[11px] font-normal leading-snug" aria-label="Map agent activity" aria-live="polite">
    {activities.map((activity, index) => {
      const isCurrent = index === activities.length - 1;
      return <li key={`${activity.stage}-${index}`} className="flex items-start gap-2">
        <span className={isCurrent ? "mt-1 size-1.5 shrink-0 animate-pulse rounded-full bg-accent-deep" : "shrink-0 text-accent-deep"} aria-hidden="true">{isCurrent ? "" : "✓"}</span>
        <span className="min-w-0 text-left text-muted">{activity.message}</span>
      </li>;
    })}
  </ol>;
}

export function ReadStageDock(props) {
  const { agentActivity, coverage, thinking, catalog, suggestionError, searchError, mapPreparing = false, mapRestoring = false } = props;
  if (searchError) return null;
  const planning = coverage.ready && (thinking || (!catalog?.all?.length && !suggestionError));
  const waiting = !coverage.ready || planning || mapPreparing;
  const label = mapRestoring ? "Opening saved map" : mapPreparing ? "Building the map"
    : !coverage.total ? "Finding articles" : !coverage.ready
    ? `${coverage.settled} / ${coverage.total} articles${coverage.failed ? ` · ${coverage.failed} ${coverage.failed === 1 ? "needs" : "need"} retry` : ""}`
    : planning ? "Preparing map options" : suggestionError ? "Map options" : "Maps ready";
  const trigger = <span className="block w-[21rem] max-w-[72vw] text-left">
    <span className="block text-xs font-medium" role="status">{label}</span>
    {waiting ? <>
    <span className="mt-2 block h-[3px] overflow-hidden bg-control" role="progressbar"
      aria-label={mapRestoring ? "Opening saved map" : mapPreparing ? "Building the map" : planning ? "Preparing map options" : "Loading articles"}
      aria-valuemin={0} aria-valuemax={coverage.total || 100}
      aria-valuenow={!mapPreparing && !planning && coverage.total ? coverage.settled : undefined}>
      <span className={`block h-full origin-left bg-ink ${mapPreparing || planning || !coverage.total ? "read-progress-indeterminate w-1/3" : "w-full transition-transform"}`}
        style={!mapPreparing && !planning && coverage.total ? { transform: `scaleX(${coverage.fraction})` } : undefined} />
    </span>
    {planning ? <AgentActivityTrace activities={agentActivity} /> : null}
    </> : <span className="mt-1 flex items-center gap-2 text-[11px] font-normal text-muted">
      {!suggestionError ? <span className="size-1.5 rounded-full bg-accent-deep" aria-hidden="true" /> : null}
      <span>{suggestionError ? "Suggestions unavailable" : `${catalog?.all?.length ?? 0} map options · choose a visual reading`}</span>
    </span>}
  </span>;
  return <InspectorPanel id="map-options" title="Map options" position="center" size="wide"
    activation="click" disabled={waiting} triggerContent={trigger}>
    <ReadStageContent {...props} />
    <ReadStageFooter {...props} />
  </InspectorPanel>;
}
