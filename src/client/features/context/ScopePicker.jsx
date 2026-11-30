"use client";
import { useState } from 'react';
import { ICON_ACTION, LABEL, TEXT_INPUT } from '@/components/ui';
import { ManagedItem, ManagerIcon } from '@/client/shared/ManagedItem';

function ScopeRow({ frame, selected, disabled, onChange, onRename, onDelete, canDelete }) {
  const [renaming, setRenaming] = useState(false);
  return <ManagedItem title={frame.title} active={selected} description={`${frame.document.frame.scope.articleIds.length} articles`}
    disabled={disabled} onSelect={() => onChange(frame.key)} actions={[
      { label:'Rename', onClick:() => setRenaming(true) },
      { label:'Delete scope', icon:'delete', destructive:true, disabled:!canDelete, onClick:() => onDelete(frame) },
    ]}>
    {renaming ? <form className="managed-inline-name flex min-w-0 flex-1 gap-1 p-2" onSubmit={event => { event.preventDefault(); const title = new FormData(event.currentTarget).get('title').trim(); if (title) { onRename(frame.key,title); setRenaming(false); } }}>
      <input className={TEXT_INPUT} name="title" aria-label="Scope name" defaultValue={frame.title} maxLength={80} required autoFocus onFocus={event => event.target.select()} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setRenaming(false); } }} />
      <button className={ICON_ACTION} type="submit" aria-label="Save scope name" title="Save name"><ManagerIcon name="check" /></button>
    </form> : null}
  </ManagedItem>;
}

export function ScopePicker({ frames, value, allowShared = false, disabled, onChange, onNew, draft, onNameChange, onRename, onDelete }) {
  if (!frames?.length) return null;
  const manager = Boolean(onRename);
  return <div className="scope-picker grid gap-1.5 py-1.5">
    <div className="scope-picker-heading flex items-center justify-between gap-2">
      {!manager || draft ? <label className={LABEL} htmlFor="canvas-scope">Scope</label> : null}
      {onNew && !draft ? <button type="button" className={`scope-add-button ${ICON_ACTION} text-[22px]`} disabled={disabled || frames.length >= 6}
        aria-label="Add scope" title={frames.length >= 6 ? "A context supports up to six scopes" : "Add scope"} onClick={onNew}>+</button> : null}
    </div>
    {manager && !draft ? <div className="scope-manager-list">
      {frames.map(frame => <ScopeRow key={frame.key} frame={frame} selected={value === frame.key} disabled={disabled} onChange={onChange} onRename={onRename} onDelete={onDelete} canDelete={frames.length > 1} />)}
    </div> : <select className={TEXT_INPUT} id="canvas-scope" value={value} disabled={disabled || Boolean(draft)} onChange={event => onChange(event.target.value)}>
      {frames.map(frame => <option key={frame.key} value={frame.key}>Scope · {frame.title}</option>)}
      {draft ? <option value={draft.key}>New scope · {draft.title || "Untitled"}</option> : null}
      {allowShared ? <option value="__shared__">All scopes</option> : null}
    </select>}
    {draft ? <label className="scope-name-field mt-1 grid gap-2 text-xs text-muted" htmlFor="new-scope-name">Scope name
      <input className={TEXT_INPUT} id="new-scope-name" value={draft.title} maxLength={80} onChange={event => onNameChange(event.target.value)} />
    </label> : null}
  </div>;
}
