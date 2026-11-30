import { setPresentationView } from "@/lib/map/presentationViewState";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fitMetroMapInView, stopMetroFocusAnimation, transformMetroMapWithPage, stopMetroTravelAnimation } from "@/lib/map/metroflowView";
import { PRESENTATION_FORMATS } from "@/lib/map/presentationCamera";

/** The page camera composes into Paper's camera; the canvas itself is never transformed. */
export function usePresentationCamera(
  active,
  canvasRef,
  scope = null,
  mapModel = null,
  editingMap = false,
  onEditMap = null,
) {
  const frameRef = useRef(null);
  const pageRef = useRef(null);
  const previousPage = useRef(null);
  const dragRef = useRef(null);
  const [mapHovered, setMapHovered] = useState(false);
  const [phase, setPhase] = useState("fitting");
  const [format, setFormat] = useState("square");
  const [camera, setCamera] = useState({ scale: 1, x: 0, y: 0 });
  const [hostSize, setHostSize] = useState({ width: 1000, height: 1000 });
  const dimensions = PRESENTATION_FORMATS[format];
  const fitScale = Math.min((hostSize.width - 48) / dimensions.width, (hostSize.height - 144) / dimensions.height);
  const scale = Math.max(.05, fitScale) * camera.scale;
  const left = (hostSize.width - dimensions.width * scale) / 2 + camera.x;
  const top = (hostSize.height - dimensions.height * scale) / 2 + 48 + camera.y;
  const viewport = { left: left + dimensions.width * scale * .03, top: top + dimensions.height * scale * .33,
    width: dimensions.width * scale * .94, height: dimensions.height * scale * .50 };

  useLayoutEffect(() => {
    const host = frameRef.current;
    if (!host) return;
    const observer = new ResizeObserver(() => setHostSize({ width: host.clientWidth, height: host.clientHeight }));
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!active) {
      previousPage.current = null;
      setPresentationView(canvas, null);
      return;
    }
    stopMetroTravelAnimation("presentation-camera");
    const next = { left, top, width: dimensions.width * scale };
    const previous = previousPage.current;
    if (previous) transformMetroMapWithPage(previous, next);
    previousPage.current = next;
    // Export reads a snapshot in canvas coordinates, independent of the outer viewing scale.
    setPresentationView(canvas, {
      left,
      top,
      ...dimensions,
      scale,
      viewport,
      scopeArticleIds: scope?.document?.frame?.scope?.articleIds ?? null,
      mapModel,
    });
  }, [active, left, top, scale, dimensions, canvasRef, scope, mapModel]);

  // Entry owns one cancellable camera animation. Reveal chrome only after it completes.
  useEffect(() => {
    if (!active) { setPhase("fitting"); return; }
    setPhase("fitting");
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      fitMetroMapInView({ padding: 32, bottomPadding: 32, duration: 560,
        onComplete: () => { if (!cancelled) setPhase("revealed"); },
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      stopMetroFocusAnimation();
    };
  }, [active]);

  // Scope selection changes the map camera only. It never redraws or changes
  // the underlying route/annotation layout.
  const previousScopeKey = useRef(scope?.key ?? null);
  useEffect(() => {
    const nextScopeKey = scope?.key ?? null;
    const changed = previousScopeKey.current !== nextScopeKey;
    previousScopeKey.current = nextScopeKey;
    if (active && changed) {
      fitMetroMapInView({ padding: 32, bottomPadding: 32, duration: 420 });
    }
  }, [active, scope?.key]);

  const isControl = (event) => event.target instanceof Element && event.target.closest(
    "[data-presentation-control], button, input, select, [role=toolbar]",
  );
  const insideMap = (event) => {
    const host = frameRef.current.getBoundingClientRect();
    const x = event.clientX - host.left, y = event.clientY - host.top;
    return x >= viewport.left && x <= viewport.left + viewport.width && y >= viewport.top && y <= viewport.top + viewport.height;
  };
  const zoom = (factor) => setCamera((current) => ({ ...current, scale: Math.max(.25, Math.min(4, current.scale * factor)) }));
  // React wheel listeners are passive; native registration lets the page own this gesture.
  useLayoutEffect(() => {
    const host = frameRef.current;
    if (!active || !host) return;
    const onWheel = (event) => {
      if (phase !== "revealed") { event.preventDefault(); event.stopPropagation(); return; }
      if (isControl(event) || (editingMap && insideMap(event))) return;
      event.preventDefault();
      event.stopPropagation();
      zoom(Math.exp(Math.max(-100, Math.min(100, event.deltaY)) * -.002));
    };
    host.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => host.removeEventListener("wheel", onWheel, true);
  }, [active, phase, editingMap, viewport.left, viewport.top, viewport.width, viewport.height]);

  const endDrag = (event) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return {
    frameRef, pageRef, format, setFormat, zoom, phase,
    mapHovered: mapHovered && !editingMap,
    reset: () => setCamera({ scale: 1, x: 0, y: 0 }),
    pageStyle: { opacity: phase === "revealed" ? 1 : 0, width: dimensions.width, height: dimensions.height, transformOrigin: "0 0", transform: `translate(${left}px, ${top}px) scale(${scale})` },
    clipStyle: active && phase === "revealed" ? { clipPath: `inset(${viewport.top}px ${hostSize.width - viewport.left - viewport.width}px ${hostSize.height - viewport.top - viewport.height}px ${viewport.left}px)` } : undefined,
    handlers: {
      onDoubleClick: event => {
        if (active && phase === "revealed" && !editingMap && !isControl(event) && insideMap(event)) {
          event.preventDefault();
          onEditMap?.();
        }
      },
      onPointerLeave: () => setMapHovered(false),
      onPointerDownCapture: (event) => {
        if (active && phase !== "revealed") { event.preventDefault(); event.stopPropagation(); }
      },
      onClickCapture: (event) => {
        if (active && phase !== "revealed") { event.preventDefault(); event.stopPropagation(); }
      },
      onPointerDown: (event) => {
        if (!active || phase !== "revealed" || event.button !== 0 || isControl(event) || (editingMap && insideMap(event))) return;
        // This is a page-pan gesture. Prevent the browser from treating the
        // same pointer movement as a text-selection drag across card chrome.
        event.preventDefault();
        dragRef.current = { x: event.clientX, y: event.clientY, camera };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event) => {
        setMapHovered(active && phase === "revealed" && !editingMap && !isControl(event) && insideMap(event));
        const drag = dragRef.current;
        if (drag) setCamera({ ...drag.camera, x: drag.camera.x + event.clientX - drag.x, y: drag.camera.y + event.clientY - drag.y });
      },
      onPointerUp: endDrag,
      onPointerCancel: endDrag,

    },
  };
}
