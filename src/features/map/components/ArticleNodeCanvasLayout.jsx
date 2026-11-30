import { useEffect, useMemo, useState } from "react";
import { PresentationControlsContext } from "./PresentationControlsContext";
import { createPortal } from "react-dom";
import { usePresentationCamera } from "@/features/map/hooks/usePresentationCamera";
import { MapAxisDirections } from "@/features/map/components/MapAxisDirections";
import { MapAxisDistribution } from "@/features/map/components/MapAxisDistribution";
import { ToolbarButton, ToolbarPlacementProvider } from "@/components/ui";

function semanticAxisDescriptorParts(label) {
  return String(label ?? "")
    .split(/\s+(?:and|&)\s+/i)
    .map(part => part.trim().replace(/[^\p{L}\p{N}\s-]/gu, "").toUpperCase())
    .filter(Boolean);
}

function PresentationSemanticAxis({ direction, label, parts, position }) {
  return <div data-presentation-axis={position} className={`absolute z-[5] grid max-w-[52%] grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 text-right text-[#11131b] pointer-events-none ${
    position === "upper" ? "top-[5%] right-[4%]" : "right-[4%] bottom-[4%]"
  }`}>
    <div className="min-w-0">
      <strong className="m-0 block text-balance font-editorial text-[clamp(1rem,1.55vw,1.35rem)] leading-[1.04] font-semibold tracking-[-.025em]">{label}</strong>
      {parts.length ? <span data-presentation-axis-descriptor className="mt-1 flex w-full justify-between gap-2 text-[clamp(.48rem,.7vw,.64rem)] leading-none font-semibold tracking-[.23em] text-[#858997] uppercase">
        {parts.map((part, index) => <span key={part} className="whitespace-nowrap">{part}{index < parts.length - 1 ? <i className="ml-2 not-italic" aria-hidden="true">/</i> : null}</span>)}
      </span> : null}
    </div>
    <span data-presentation-axis-arrow className="self-start font-sans text-[1.35em] leading-none font-normal tracking-normal" aria-hidden="true">{direction}</span>
  </div>;
}

/** Provides the persistent canvas and axis chrome shared by map renderers. */
export function ArticleNodeCanvasLayout({ children, state }) {
  const {
    activePathModel, externalRouteManagerHost, externalToolbarHost, lockedViewport, mapEditable,
    mapSummary, mapTitle, renderSurface, setMapEditable,
    mapHeader, persistentCanvasRef, routeManager, setCanvasOverlayHost,
    setInternalToolbarHost, showPathMap, toolbarHost,
    verticalTime, xAxisSvgRef, yAxisLabels, yAxisSvgRef,
  } = state;
  const isPresentation = renderSurface === "present";
  // The toolbar is portaled into a host, so it cannot read its placement from
  // its own DOM ancestors. This layout owns the host, so it publishes it.
  const toolbarPlacement = useMemo(
    () => ({
      floating: Boolean(externalToolbarHost),
      presenting: isPresentation,
      slot: externalToolbarHost === undefined,
    }),
    [externalToolbarHost, isPresentation],
  );
  const upperAxis = yAxisLabels[0]?.label;
  const lowerAxis = yAxisLabels.at(-1)?.label;
  const upperAxisDescriptor = semanticAxisDescriptorParts(upperAxis);
  const lowerAxisDescriptor = semanticAxisDescriptorParts(lowerAxis);
  const [scopeKey, setScopeKey] = useState("");
  const scopes = activePathModel?.frameDocument?.map?.frames ?? [];
  const scope = scopes.find(entry => entry.key === scopeKey) ?? null;
  const page = usePresentationCamera(
    isPresentation,
    persistentCanvasRef,
    scope,
    activePathModel?.map,
    mapEditable,
    () => setMapEditable(true),
  );
  useEffect(() => {
    if (!isPresentation || !mapEditable) return;
    const exitEditing = event => {
      if (event.key === "Escape") { event.preventDefault(); setMapEditable(false); }
    };
    window.addEventListener("keydown", exitEditing);
    return () => window.removeEventListener("keydown", exitEditing);
  }, [isPresentation, mapEditable, setMapEditable]);
  const presentationControls = isPresentation && !mapEditable && page.phase === "revealed" ? <div
    className="presentation-toolbar-fields"
    data-presentation-control
    aria-label="Presentation controls"
    onPointerDownCapture={(event) => event.stopPropagation()}
    onPointerDown={(event) => event.stopPropagation()}
    onPointerMove={(event) => event.stopPropagation()}
    onPointerUp={(event) => event.stopPropagation()}
    onWheel={(event) => event.stopPropagation()}
  >
    {scopes.length > 1 ? <label>Scope <select aria-label="Presentation scope"
      value={scope?.key ?? ""} onChange={event => setScopeKey(event.target.value)}>
      <option value="">All scopes</option>
      {scopes.map(entry => <option key={entry.key} value={entry.key}>{entry.title ?? entry.key}</option>)}
    </select></label> : null}
    <label>Format <select
      aria-label="Presentation format"
      value={page.format}
      onChange={(event) => {
        page.setFormat(event.target.value);
      }}
    >
      <option value="square">Square</option>
      <option value="portrait">Portrait</option>
      <option value="landscape">Landscape</option>
    </select></label>
    <ToolbarButton title="Center the whole card and fit it to your screen" onClick={() => page.reset()}>Fit card to screen</ToolbarButton>
  </div> : null;
  return <ToolbarPlacementProvider value={toolbarPlacement}>
    <PresentationControlsContext.Provider value={presentationControls}><div
    className={`article-node-frame${verticalTime ? " time-vertical" : ""}${isPresentation ? " presentation-stage" : ""}`}
    ref={page.frameRef}
    {...page.handlers}
  >
    {externalRouteManagerHost && routeManager
      ? createPortal(routeManager, externalRouteManagerHost)
      : null}
    {externalToolbarHost === undefined
      ? <header className={`metro-map-meta${mapHeader ? "" : " controls-only"}`}>
        {mapHeader}
        <div className="metro-map-controls-slot" ref={setInternalToolbarHost} />
      </header>
      : null}
    {!isPresentation ? <>
      <MapAxisDirections labels={yAxisLabels} verticalTime={verticalTime} />
      <MapAxisDistribution
        axis={{ name: "y", ref: yAxisSvgRef }}
        axisLabels={yAxisLabels}
        verticalTime={verticalTime}
      />
      <span className="canvas-x-axis-label" aria-hidden="true">
        {verticalTime ? "semantic meaning →" : "publication time →"}
      </span>
    </> : null}
    {isPresentation ? <div className="presentation-wrapper" ref={page.pageRef}
      data-presentation-phase={page.phase}
      data-presentation-format={page.format} style={page.pageStyle}>
      <>
        <header className="explore-presentation-header" aria-label="Map introduction">
          <span>Narrative map</span>
          <h1>{mapTitle}</h1>
          {mapSummary ? <p>{mapSummary}</p> : null}
        </header>
        {upperAxis ? <PresentationSemanticAxis
          direction="↑" label={upperAxis} parts={upperAxisDescriptor} position="upper"
        /> : null}
        <footer className="explore-presentation-footer">
          <div className="explore-presentation-legend" aria-label="Map legend">
            <span><i className="station" />Each circle represents a news article</span>
            {activePathModel?.tracks.slice(0, 2).map((track) => <span key={track.id}>
              <i className="route" style={{ "--route-color": track.color }} />{track.label}
            </span>)}
            <div className="presentation-frank-brand" aria-label="News Metro">
              <img className="presentation-newsmetro-mark" src="/brand/newsmetro-symbol-small-blue.svg" alt="" aria-hidden="true" />
              <span>News Metro · made by</span>
              <img src="/frank-signature.svg" alt="" aria-hidden="true" />
            </div>
          </div>
        </footer>
        {lowerAxis ? <PresentationSemanticAxis
          direction="↓" label={lowerAxis} parts={lowerAxisDescriptor} position="lower"
        /> : null}
      </>
    </div> : null}
    {isPresentation && !mapEditable && page.phase === "revealed" ?
      <div className={`presentation-map-entry${page.mapHovered ? " is-hovered" : ""}`} style={page.pageStyle}>
        <div className="presentation-map-entry-window" role="button" tabIndex={0}
          aria-label="Edit map. Double-click the map or press Enter."
          onKeyDown={event => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setMapEditable(true); }
          }}>
          <span>Double-click to edit map</span>
        </div>
      </div> : null}
    {isPresentation && mapEditable && page.phase === "revealed" ?
      <div className="presentation-edit-overlay" style={page.pageStyle}>
        <div className="presentation-edit-shade" />
        <div className="presentation-edit-window">
          <div className="presentation-edit-badge">
            <strong>Editing map</strong>
            <span>Scroll to zoom · drag to adjust</span>
            <button type="button" data-presentation-control onClick={() => setMapEditable(false)}>Done · Esc</button>
          </div>
        </div>
      </div> : null}
    <div className={`article-node-compose persistent-paper-compose${
      toolbarHost ? " toolbar-external" : ""
    }${showPathMap ? " article-path-compose" : ""}${lockedViewport ? " frame-locked" : ""}`}

    >
      <div className="metro-canvas-wrap persistent-paper-surface" style={{ ...page.clipStyle, pointerEvents: isPresentation && !mapEditable ? "none" : undefined }}>
        <canvas
          ref={persistentCanvasRef}
          aria-label={showPathMap ? "news_metro" : "Article station map"}
          data-station-navigation={isPresentation ? "disabled" : "enabled"}
          data-map-mode={showPathMap ? (mapEditable ? "edit" : "read") : "frame"}
        />
        <div className="persistent-paper-overlays" ref={setCanvasOverlayHost} />
      </div>
      {children}
    </div>
    {!isPresentation ? <MapAxisDistribution
      axis={{ name: "x", ref: xAxisSvgRef }}
      axisLabels={yAxisLabels}
      verticalTime={verticalTime}
    /> : null}
  </div></PresentationControlsContext.Provider>
  </ToolbarPlacementProvider>;
}
