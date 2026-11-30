import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { inspectorLayout } from '@/lib/context/inspectorLayout';
import { cx, INSPECTOR_FOOTER, TITLE } from '@/components/ui';
import { useNarrowViewport } from '@/client/shared/useNarrowViewport';
import { PANEL_MOTION } from '@/components/ui/motion';

export const InspectorLayoutContext = createContext(null);
const POPOVER_WIDTHS = {
  wide: "min(28rem, calc(100vw - 2rem))",
};

export function InspectorWorkspace({ workspaceRef, stage, className, children }) {
  const [width, setWidth] = useState(1280);
  const [openPanel, setOpenPanel] = useState(null);
  useEffect(() => {
    const element = workspaceRef.current;
    if (!element) return;
    const record = () => {
      const measuredWidth = Math.round(element.getBoundingClientRect().width || element.clientWidth);
      // The story stage can briefly be at width zero while the outer stage
      // track is moving. Keeping the last real width prevents a desktop card
      // from remounting visually as a full-width mobile sheet mid-transition.
      if (measuredWidth > 0) setWidth(measuredWidth);
    };
    const observer = new ResizeObserver(record);
    const frame = window.requestAnimationFrame(record);
    record();
    observer.observe(element);
    window.addEventListener('resize', record);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', record);
    };
  }, [workspaceRef]);
  useEffect(() => { setOpenPanel(null); }, [stage]);
  const layout = inspectorLayout(width);
  return <InspectorLayoutContext.Provider value={{ ...layout, stage, openPanel, setOpenPanel }}>
    <div ref={workspaceRef} data-panel-stage={stage} data-inspector-layout="floating"
      className={className}
      style={{ '--inspector-width': `${layout.panelWidth}px`, '--stage-context-width': `${layout.panelWidth}px`, '--workflow-panel-width': `${layout.panelWidth}px`, '--edition-gutter': `${layout.gutter}px` }}>
      {children}
    </div>
  </InspectorLayoutContext.Provider>;
}

// Ordinary inspectors are the original visible, bottom-aligned cards.
// Read's loading/ready control explicitly opts into a popover.
export function InspectorPanel(props) {
  if (props.activation === 'click') return <InspectorPopover {...props} />;
  return <InspectorCard {...props} />;
}

function InspectorCard({ id, title, position = 'right', children, className = '', variant = 'control' }) {
  const { sheet } = useContext(InspectorLayoutContext);
  const narrow = useNarrowViewport();
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  return <motion.aside
    initial={{ opacity: 0, x: position === 'left' ? -24 : 24 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: position === 'left' ? -24 : 24 }}
    transition={PANEL_MOTION} aria-label={`${title} inspector`} data-inspector={id} data-position={position}
    data-mobile-collapsed={narrow && mobileCollapsed ? "true" : "false"}
    className={cx(
      "inspector-card absolute z-[15] flex min-h-0 flex-col overflow-hidden border border-line bg-panel",
      `position-${position}`,
      narrow && "transition-[height,max-height] duration-200 ease-out motion-reduce:transition-none",
      narrow && mobileCollapsed && "!h-[3.25rem] !max-h-[3.25rem]",
      narrow && variant === "context" && "!inset-x-0 !top-auto !bottom-0 !h-auto !w-full !max-h-[42dvh]",
      sheet
        ? "inset-x-0"
        : "bottom-0 max-h-[calc(100%-64px)] w-[var(--inspector-width)]",
      sheet && position === "left" && "top-16 max-h-[22dvh]",
      sheet && position !== "left" && "bottom-0 max-h-[52dvh]",
      !sheet && position === "left" && "left-0 right-auto",
      !sheet && position !== "left" && "right-0 left-auto",
      className,
    )}>
    {variant === 'control' ? <header className={cx("shrink-0 px-4 pt-4 pb-3", narrow && "p-0")}>
      {narrow ? <button type="button" aria-expanded={!mobileCollapsed}
        onClick={() => setMobileCollapsed(value => !value)}
        className="flex min-h-[3.25rem] w-full items-center justify-between gap-3 border-0 bg-panel px-4 text-left text-sm text-ink">
        <span><strong className="font-semibold">{title}</strong><small className="ml-2 text-[11px] font-normal text-muted">{mobileCollapsed ? "Open controls" : "Hide controls"}</small></span>
        <span className="text-xs font-semibold text-muted" aria-hidden="true">{mobileCollapsed ? "Open" : "Hide"}</span>
      </button> : <h2 className={`${TITLE} text-[20px]`}>{title}</h2>}
    </header> : null}
    <div inert={narrow && mobileCollapsed ? "" : undefined} aria-hidden={narrow && mobileCollapsed}
      className={cx("inspector-content min-h-0 overflow-auto overscroll-contain", narrow && mobileCollapsed && "invisible")}>
      {children}
    </div>
  </motion.aside>;
}

// The bottom handle never moves. Pointer proximity previews the panel; a click
// pins it for editing. Only one inspector opens, without resizing the document.
function InspectorPopover({ id, title, position = 'right', children, revealKey, activation = 'hover', triggerContent, disabled = false, className = '', size = 'default' }) {
  const { openPanel, setOpenPanel, sheet } = useContext(InspectorLayoutContext);
  const contentId = useId();
  const rootRef = useRef(null);
  const closeTimer = useRef(null);
  const revealTimer = useRef(null);
  const lastReveal = useRef(revealKey);
  const suppressed = useRef(false);
  const reducedMotion = useReducedMotion();
  const expanded = openPanel?.id === id;
  const pinned = expanded && openPanel.mode === 'pinned';
  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const dismiss = () => {
    cancelClose();
    suppressed.current = true;
    setOpenPanel(current => current?.id === id ? null : current);
  };
  const preview = () => {
    cancelClose();
    if (suppressed.current || activation === 'click' || disabled) return;
    setOpenPanel(current => current?.mode === 'pinned' ? current : { id, mode: 'preview' });
  };
  const leave = () => {
    suppressed.current = false;
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      if (rootRef.current?.contains(document.activeElement)) return;
      setOpenPanel(current => current?.id === id && current.mode !== 'pinned' ? null : current);
    }, 280);
  };
  useEffect(() => {
    if (lastReveal.current === revealKey) return;
    lastReveal.current = revealKey;
    setOpenPanel(current => current?.mode === 'pinned' ? current : { id, mode: 'preview' });
    window.clearTimeout(revealTimer.current);
    revealTimer.current = window.setTimeout(() => {
      if (rootRef.current?.matches(':hover') || rootRef.current?.contains(document.activeElement)) return;
      setOpenPanel(current => current?.id === id && current.mode !== 'pinned' ? null : current);
    }, 2200);
  }, [revealKey, id, setOpenPanel]);
  useEffect(() => {
    if (!disabled) return;
    setOpenPanel(current => current?.id === id ? null : current);
  }, [disabled, id, setOpenPanel]);
  useEffect(() => {
    if (!expanded) return;
    // Document bubbling lets menus consume Escape first, then closes the
    // inspector before the canvas' window-level keyboard shortcuts run.
    const onKeyDown = event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      rootRef.current?.querySelector('[aria-controls]')?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [expanded, id, setOpenPanel]);
  useEffect(() => () => { window.clearTimeout(closeTimer.current); window.clearTimeout(revealTimer.current); }, []);
  return <motion.aside ref={rootRef} initial={false}
    animate={{ opacity: 1, y: 0 }}
    transition={reducedMotion ? { duration: 0 } : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }} aria-label={`${title} inspector`} data-inspector={id} data-expanded={expanded} data-pinned={pinned} data-position={position}
    onPointerEnter={event => { if (event.pointerType === 'mouse' && !event.buttons) preview(); }}
    onPointerLeave={leave}
    onFocusCapture={event => { if (event.target.matches(':focus-visible')) preview(); }}
    onBlurCapture={leave}
    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); dismiss(); rootRef.current?.querySelector('[aria-controls]')?.focus(); } }}
    className={cx(
      "inspector-panel absolute bottom-0 z-[15] p-0",
      position === "left" && "left-0",
      position === "center" && "left-1/2 -translate-x-1/2",
      sheet && position !== "center" ? "w-1/2" : "w-auto",
      className,
    )}>
    <motion.div id={contentId} inert={!expanded} aria-hidden={!expanded}
      style={!sheet && POPOVER_WIDTHS[size] ? { width: POPOVER_WIDTHS[size] } : undefined}
      initial={false} animate={{ opacity: expanded ? 1 : 0, y: expanded ? 0 : 8, visibility: expanded ? 'visible' : 'hidden' }}
      transition={reducedMotion ? { duration: 0 } : PANEL_MOTION}
      onPointerDownCapture={() => setOpenPanel({ id, mode: 'pinned' })}
      className={cx(
        "absolute bottom-[calc(100%-4px)] flex max-h-[calc(100dvh-144px)] min-h-0 flex-col overflow-hidden border border-line bg-panel shadow-popover",
        expanded ? "pointer-events-auto" : "pointer-events-none",
        sheet ? "max-h-[60dvh] w-[200%]" : "w-[var(--inspector-width)]",
        position === "left" ? "left-0" : position === "center" ? "left-1/2 -translate-x-1/2" : "right-0",
      )}>
      <div className="inspector-content min-h-0 overflow-auto overscroll-contain">{children}</div>
    </motion.div>
    <button type="button" disabled={disabled} aria-controls={contentId} aria-expanded={expanded} aria-label={`${pinned ? 'Close' : 'Open'} ${title.toLowerCase()}`}
      title={pinned ? 'Close inspector' : 'Click to keep open'}
      onClick={() => pinned ? dismiss() : setOpenPanel({ id, mode: 'pinned' })}
      className={cx(
        "relative flex min-h-10 items-center justify-between gap-5 rounded-none border border-line bg-panel px-3 py-2 text-sm font-semibold text-ink shadow-sm",
        sheet ? "w-full" : position === "center" ? "w-[min(24rem,calc(100vw-2rem))]" : "min-w-32",
      )}>
      <span>{triggerContent ?? title}</span>
      {!disabled ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d={pinned ? 'm6 6 12 12M6 18 18 6' : expanded ? 'm6 9 6 6 6-6' : 'm6 15 6-6 6 6'} />
      </svg> : null}
    </button>
  </motion.aside>;
}

export function InspectorFooter({ children }) {
  return <footer className={INSPECTOR_FOOTER}>{children}</footer>;
}

export function InspectorBackLink({ label, detail, onClick }) {
  return <button type="button" onClick={onClick} className="flex min-h-9 w-full items-center justify-between gap-3 rounded-none border-0 bg-transparent p-0 text-left text-xs text-accent-deep">
    <span className="flex items-center gap-2 font-semibold"><span aria-hidden="true">←</span>{label}</span>
    {detail ? <span className="text-muted">{detail}</span> : null}
  </button>;
}
