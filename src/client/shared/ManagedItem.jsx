import { useEffect, useRef, useState } from 'react';

export function ManagerIcon({ name }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'delete' ? <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7" /></> : name === 'visibility' ? <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></> : name === 'check' ? <path d="m5 12 4 4L19 6" /> : <><path d="m4 16 12-12 4 4L8 20H4v-4ZM14 6l4 4" /></>}
  </svg>;
}

/** Select the row directly; occasional actions live in its More menu. */
export function ManagedItem({ title, description, children, active = false, color, onSelect, disabled = false, actions = [] }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null), more = useRef(null), menu = useRef(null);
  useEffect(() => {
    if (!open) return;
    const itemBounds = root.current?.getBoundingClientRect();
    const panelBottom = root.current?.closest('.stage-workflow-panel')?.getBoundingClientRect().bottom ?? window.innerHeight;
    if (menu.current && itemBounds && itemBounds.bottom + menu.current.offsetHeight > panelBottom - 64) {
      menu.current.style.top = 'auto';
      menu.current.style.bottom = '100%';
    }
    menu.current?.querySelector('button:not(:disabled)')?.focus();
    const dismiss = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);
  return <div className={`managed-item relative my-0.5 border-0 ${active ? 'is-active bg-selected' : ''}`} ref={root}>
    <div className="managed-item-row flex min-h-10 items-center">
      {children ?? <button type="button" className="managed-item-select flex min-h-10 min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-2 text-left text-ink hover:bg-control disabled:opacity-40" disabled={disabled} onClick={onSelect} aria-pressed={color ? undefined : active} title={`Edit ${title} on map`}>
        {color ? <span className="managed-route-color h-[3px] w-4 shrink-0 rounded-sm" style={{backgroundColor:color}} aria-hidden="true" /> : null}
        <span className="min-w-0 flex-1"><strong className="block text-[13px] font-semibold break-words">{title}</strong>{description ? <small className="mt-0.5 block text-[11px] text-muted">{description}</small> : null}</span>
        {active ? <ManagerIcon name="check" /> : null}
      </button>}
      <button ref={more} type="button" className="managed-more-button grid h-9 w-[34px] shrink-0 place-items-center border-0 bg-transparent text-xl text-muted hover:bg-control disabled:opacity-40 pointer-coarse:size-11" disabled={disabled} aria-label={`More options for ${title}`} title="More options" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>⋯</button>
    </div>
    {open ? <div className="managed-menu absolute right-1 z-20 w-[190px] rounded-[3px] border border-line bg-panel p-1 shadow-popover" role="menu" aria-label={`${title} actions`} ref={menu} style={{ top: 40 }} onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); more.current?.focus(); event.stopPropagation(); }
      const items = [...menu.current.querySelectorAll('button:not(:disabled)')];
      if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
        event.preventDefault(); const index = items.indexOf(document.activeElement);
        items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length-1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
      }
    }}>
      {actions.map(action => <button key={action.label} type="button" role="menuitem" disabled={action.disabled} className={`flex min-h-9 w-full items-center gap-2 rounded-[3px] border-0 bg-transparent px-2.5 py-2 text-left text-[13px] hover:bg-selected focus-visible:bg-selected pointer-coarse:min-h-11 ${action.destructive ? 'text-red-700' : 'text-ink'}`}  onClick={() => { setOpen(false); more.current?.focus(); action.onClick(); }}><ManagerIcon name={action.icon ?? 'edit'} />{action.label}</button>)}
    </div> : null}
  </div>;
}
