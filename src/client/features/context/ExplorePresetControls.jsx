import { InspectorFooter } from "@/client/shared/InspectorPanel";
import { useEffect, useRef, useState } from "react";
import { resolutionFromSlider, resolutionToSlider } from "@/lib/context/frameResolution.js";
import { FRAME_AXIS_MAX_LENGTH, frameAxisIsEmpty, frameAxisProblem } from "@/lib/context/frameAxisDefinition";
import {
  ICON_ACTION,
  LABEL,
  NOTE,
  PRIMARY_ACTION,
  SECONDARY_ACTION,
  SMALL_ACTION,
  TEXT_INPUT,
  TITLE,
} from "@/components/ui";

const rangeDate = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
});

function timeRangeLabel(start, end) {
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "Calculating…";
  const startDate = new Date(start);
  const endDate = new Date(end);
  const year = startDate.getFullYear() === endDate.getFullYear()
    ? ` ${endDate.getFullYear()}`
    : ` ${startDate.getFullYear()}-${endDate.getFullYear()}`;
  return `${rangeDate.format(startDate)} - ${rangeDate.format(endDate)}${year}`;
}

function ContextIcon({ kind }) {
  return <svg className="context-element-icon shrink-0 text-muted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    {kind === "semantic" ? <><path d="M8 4v16m-3-3 3 3 3-3M5 7l3-3 3 3M14 6h6M14 12h4M14 18h6" /></> : kind === "scope" ? <><path strokeDasharray="3 2" d="M3 3h18v18H3z" /><path d="M6 8h8v9H6zM11 6h7v8" /></> : <><circle cx="7" cy="7" r="2" /><circle cx="17" cy="7" r="2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /><path d="M10 7h4M7 10v4M17 10v4M10 17h4" /></>}
  </svg>;
}

export function FrameControls({
  scopeControl = null,
  onAddScope = null,
  addScopeDisabled = false,
  scopeOnly = false,
  newScope = false,
  scopeNameValid = true,
  sharedEditing = false,
  resolutionZoom = 1,
  resolutionEditVersion = 0,
  onResolutionChange,
  onEditSemantic,
  contextSettingsDisabled = false,
  resolutionLabel = "Balanced",
  contextFacts = null,
  visibleArticleCount = 0,
  visibleStationCount = 0,
  viewXStartMs = null,
  viewXEndMs = null,
  busy = false,
  axisBusy = false,
  axisUpper = "",
  axisLower = "",
  axisApplied = false,
  semanticPositionEnabled = true,
  axisPickPole = null,
  axisUpperFromArticle = false,
  axisLowerFromArticle = false,
  locked = false,
  onAxisChange,
  onSemanticPositionChange,
  onApplyAxis,
  onPickArticle,
  onLock,
  canDiscard = false,
  onDiscard,
  kicker = "Context",
  presetNote = null,
}) {
  const [expandedElement, setExpandedElement] = useState(null);
  const previousResolutionEditRef = useRef(resolutionEditVersion);
  useEffect(() => {
    if (previousResolutionEditRef.current === resolutionEditVersion) return;
    previousResolutionEditRef.current = resolutionEditVersion;
    setExpandedElement("resolution");
  }, [resolutionEditVersion]);
  const semanticExpanded = expandedElement === "semantic";
  const facts = contextFacts ?? { upper: axisUpper, lower: axisLower, articleCount: visibleArticleCount, stationCount: visibleStationCount, scopeCount: 1, start: viewXStartMs, end: viewXEndMs };
  const groupingPercent = facts.articleCount ? Math.round((1 - facts.stationCount / facts.articleCount) * 100) : 0;
  const groupingDescription = groupingPercent >= 55 ? "Broad overview" : groupingPercent >= 28 ? "Related articles grouped" : groupingPercent >= 10 ? "Some related articles grouped" : "Most articles shown separately";
  const enoughStations = visibleStationCount >= (scopeOnly ? 1 : 2);
  const axisEmpty = frameAxisIsEmpty({ upper: axisUpper, lower: axisLower });
  const axisReady = !semanticPositionEnabled || axisEmpty || axisApplied;
  const axisProblem = locked || !semanticPositionEnabled ? null : frameAxisProblem({ upper: axisUpper, lower: axisLower });
  const blockedReason = !scopeNameValid ? "Name the new scope." : busy
    ? "Preparing the stations…"
    : !axisReady
      ? axisProblem ?? "Apply the meaning axis before using this frame."
    : enoughStations
      ? null
      : scopeOnly ? "Select at least one station with Rectangle or Lasso." : "Make the frame larger or zoom out until it contains at least 2 stations.";

  const pole = (side) => {
    const upper = side === "upper";
    const id = `frame-axis-${side}`;
    const picking = axisPickPole === side;
    const fromArticle = upper ? axisUpperFromArticle : axisLowerFromArticle;
    return <div>
      <label className={LABEL} htmlFor={id}>{upper ? "Top of map" : "Bottom of map"}</label>
      <div className="mt-1.5 flex gap-1.5">
        <input
          id={id}
          type="text"
          className={`${TEXT_INPUT} ${picking ? "border-ink ring-2 ring-ink/20" : ""}`}
          maxLength={FRAME_AXIS_MAX_LENGTH}
          value={upper ? axisUpper : axisLower}
          disabled={locked || axisBusy}
          onChange={(event) => onAxisChange?.(side, event.target.value)}
          placeholder={upper ? "e.g. public benefit" : "e.g. private cost"}
        />
        {!locked ? <button
          type="button"
          className={`${SMALL_ACTION} ${picking ? "border-ink bg-ink text-[#fbfbf8]" : ""}`}
          aria-pressed={picking}
          disabled={axisBusy || busy}
          onClick={() => onPickArticle?.(side)}
        >{picking ? "Cancel" : fromArticle ? "Change" : "Pick"}</button> : null}
      </div>
    </div>;
  };

  return <div className="flex min-h-full flex-col">


    <div className="context-dependency-tree mx-4 flex-1">
      <section className="context-element-section relative border-t border-line py-3" aria-label="Semantic settings">
        <button type="button" className="context-fold-heading flex min-h-7 w-full flex-1 items-center justify-between gap-3 border-0 bg-transparent p-0 text-left text-muted disabled:opacity-40 pointer-coarse:min-h-11" aria-label="Edit semantic Y" aria-expanded={semanticExpanded && !scopeOnly}
          disabled={contextSettingsDisabled || busy || axisBusy} onClick={() => { if (!semanticExpanded || scopeOnly) onEditSemantic?.(); setExpandedElement(semanticExpanded && !scopeOnly ? null : "semantic"); }}>
          <span className="context-element-title flex items-center gap-2 text-sm font-semibold text-ink [&_small]:text-xs [&_small]:font-normal [&_small]:text-muted"><ContextIcon kind="semantic" />Semantic Y <small>{semanticPositionEnabled ? "Meaning" : "Timeline"}</small></span><span aria-hidden="true">{semanticExpanded && !scopeOnly ? "⌄" : "›"}</span>
        </button>
        {semanticExpanded && !scopeOnly ? <>
        <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-sm border border-line px-3 py-2.5 text-sm text-ink">
          <span className="grid gap-0.5">
            <strong className="font-semibold">Semantic position</strong>
            <small className="text-xs leading-snug text-muted">{semanticPositionEnabled ? "Arrange articles by meaning." : "Timeline: all articles sit on one baseline."}</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-label="Position articles by meaning"
            className="size-4 shrink-0 cursor-pointer accent-ink disabled:cursor-default"
            checked={semanticPositionEnabled}
            disabled={locked || axisBusy || busy}
            onChange={(event) => onSemanticPositionChange?.(event.target.checked)}
          />
        </label>
        {semanticPositionEnabled ? <div className="mt-3.5 grid gap-2.5">
          {pole("upper")}
          <div className="flex items-center gap-2" aria-hidden="true">
            <i className="h-px flex-1 bg-ink/20" />
            <span className="text-[0.58rem] font-bold tracking-[0.12em] text-muted uppercase">Neutral</span>
            <i className="h-px flex-1 bg-ink/20" />
          </div>
          {pole("lower")}
        </div> : <p className={`${NOTE} mt-3.5`}>Time remains left to right. Your meaning poles are kept and can be restored by turning this back on.</p>}

        {!locked && semanticPositionEnabled ? <div className="mt-3.5 flex items-end justify-between gap-3">
          <small className={`${NOTE} ${axisProblem ? "text-[#8e2929]" : ""}`} aria-live="polite">
            {axisPickPole
              ? `Choose an article for the ${axisPickPole === "upper" ? "top" : "bottom"} pole on the map or in Articles.`
              : axisProblem ?? (axisEmpty
                ? "Blank keeps the default meaning layout."
                : axisApplied
                  ? "The map now uses this meaning axis."
                  : "Applying remaps articles and updates the frame.")}
          </small>
          <button
            type="button"
            className={SMALL_ACTION}
            disabled={axisEmpty || Boolean(axisProblem) || axisBusy || axisApplied || Boolean(axisPickPole)}
            onClick={onApplyAxis}
          >{axisBusy ? "Applying…" : axisApplied ? "Applied" : "Apply"}</button>
        </div> : null}

        </> : null}
      </section>
      <section className="context-element-section context-scopes-section relative border-t border-line py-3" aria-labelledby="context-scopes-title">
        <div className="context-frame-heading flex items-center gap-2.5">
        <button type="button" className="context-fold-heading flex min-h-7 w-full flex-1 items-center justify-between gap-3 border-0 bg-transparent p-0 text-left text-muted disabled:opacity-40 pointer-coarse:min-h-11" id="context-scopes-title" aria-label="Edit frame and scopes" aria-expanded={expandedElement === "frame" || newScope} onClick={() => setExpandedElement(expandedElement === "frame" ? null : "frame")}>
          <span className="context-element-title flex items-center gap-2 text-sm font-semibold text-ink [&_small]:text-xs [&_small]:font-normal [&_small]:text-muted"><ContextIcon kind="scope" />Frame <small>{facts.scopeCount} {facts.scopeCount === 1 ? "scope" : "scopes"}</small></span><span aria-hidden="true">{expandedElement === "frame" || newScope ? "⌄" : "›"}</span>
        </button>
          {onAddScope ? <button type="button" className={`scope-add-button ${ICON_ACTION} text-[22px]`} aria-label="Add scope" title="Add scope" disabled={addScopeDisabled} onClick={() => { setExpandedElement("frame"); onAddScope(); }}>+</button> : null}
        </div>
        {expandedElement === "frame" || newScope ? <div className="context-scope-children mt-2 [&_.scope-picker-heading]:hidden">
                    {scopeControl ?? <p className={NOTE}>Draw the first scope on the map.</p>}
        </div> : null}
      </section>
      <section className="context-element-section relative border-t border-line py-3" aria-labelledby="context-resolution-title">
        <button type="button" className="flex min-h-7 w-full items-center justify-between gap-3 border-0 bg-transparent p-0 text-left pointer-coarse:min-h-11"
          id="context-resolution-title" aria-expanded={expandedElement === "resolution"} aria-controls="context-resolution-controls"
          onClick={() => setExpandedElement(current => current === "resolution" ? null : "resolution")}>
          <span className="flex items-center gap-2 text-sm font-semibold text-ink"><ContextIcon kind="resolution" />Resolution</span>
          <span className="flex items-center gap-3 text-xs text-muted">{resolutionLabel}<span aria-hidden="true">{expandedElement === "resolution" ? "⌄" : "›"}</span></span>
        </button>
        {expandedElement === "resolution" ? <div id="context-resolution-controls">
        <input id="context-resolution" aria-label="Resolution" type="range" min="0" max="100" step="0.1"
          className="mt-3 block h-5 w-full cursor-pointer accent-ink disabled:cursor-default disabled:opacity-40"
          value={Number(resolutionToSlider(resolutionZoom).toFixed(1))} aria-valuetext={`${resolutionLabel}, ${visibleStationCount} stations`}
          disabled={busy || contextSettingsDisabled}
          onChange={event => onResolutionChange?.(resolutionFromSlider(Number(event.target.value)))} />
        <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden="true"><span>More grouped</span><span>More detail</span></div>
        </div> : null}
      </section>
    </div>
    <section className="context-facts mx-4 mt-0.5 mb-3 border-t border-line pt-3 [&_dl]:mt-2 [&_dl]:grid [&_dl]:gap-1.5 [&_dl>div]:grid [&_dl>div]:grid-cols-[60px_1fr] [&_dl>div]:gap-2 [&_dl>div]:text-[11px] [&_dl>div]:leading-[1.35] [&_dt]:text-muted [&_dd]:m-0 [&_dd]:text-ink" aria-label="Map facts" aria-live="polite">
      <h3 className={LABEL}>Map</h3>
      <dl>
        <div><dt>Up / down</dt><dd>{facts.upper && facts.lower ? `${facts.upper} above · ${facts.lower} below` : facts.semanticKind === "none" ? "All articles on one level" : "Articles positioned by meaning"}</dd></div>
        <div><dt>Left / right</dt><dd>Earlier → later publication<br />{timeRangeLabel(facts.start, facts.end)}</dd></div>
        <div><dt>Frame</dt><dd>{facts.scopeCount} {facts.scopeCount === 1 ? "scope" : "scopes"} · {facts.articleCount} articles</dd></div>
        <div><dt>Resolution</dt><dd>{groupingDescription}<br />{facts.articleCount} articles in {facts.stationCount} stations</dd></div>
      </dl>
    </section>

    <InspectorFooter>
      <button
        className={PRIMARY_ACTION}
        type="button"
        disabled={busy || !enoughStations || !axisReady || !scopeNameValid}
        title={blockedReason ?? "Lock this context for connecting routes"}
        onClick={onLock}
      >
        {busy ? "Saving context…" : newScope ? "Create scope & lock context" : "Lock context & connect"} <span aria-hidden="true">→</span>
      </button>
      {canDiscard ? <button
        className={SECONDARY_ACTION}
        type="button"
        disabled={busy || axisBusy}
        onClick={onDiscard}
      >{newScope ? "Cancel new scope" : "Discard changes"} <span aria-hidden="true">↩</span></button> : null}
      <small className={NOTE} aria-live="polite">{blockedReason}</small>
    </InspectorFooter>
  </div>;
}
