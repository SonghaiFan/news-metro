import { useEffect, useRef } from "react";
import { HowItWorksDialog } from "@/client/shared/HowItWorksDialog";

// Primary destinations stay stable. The temporary editor exposes its location
// and its two tools without turning them into permanent app destinations.
export function AppNavigation({ mode, frameLocked, frameDirty, trackCount, busy, onHome, onNavigate }) {
  const editorRef = useRef(null);
  const editing = ["frame", "connect", "edit"].includes(mode);
  const context = mode === "frame";
  useEffect(() => {
    const dismiss = event => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      const editor = editorRef.current;
      if (!editor?.open || (event.type !== "keydown" && editor.contains(event.target))) return;
      editor.open = false;
      if (event.type === "keydown") editor.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", dismiss); };
  }, []);
  useEffect(() => { if (!editing && editorRef.current) editorRef.current.open = false; }, [editing]);
  const go = stage => {
    if (editorRef.current?.open) {
      editorRef.current.open = false;
      editorRef.current.querySelector("summary")?.focus();
    }
    onNavigate(stage);
  };
  const destination = "min-h-[38px] min-w-0 rounded-none border-0 bg-transparent px-3 py-1.5 text-[13px] font-semibold text-muted aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_-2px_var(--ink)] disabled:opacity-40 pointer-coarse:min-h-11 max-[720px]:min-h-11 max-[720px]:px-2 max-[720px]:text-xs";
  const menuAction = "relative block w-full rounded-[3px] border-0 bg-transparent py-2.5 pr-8 pl-3 text-left text-sm text-ink hover:bg-control disabled:opacity-40 [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:text-muted";
  return <header data-home={mode === "create"} className={`app-header frank-app-header relative z-50 !grid !grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 border-0 border-b backdrop-blur-none max-[720px]:!grid-cols-[auto_minmax(0,1fr)_auto] max-[720px]:!grid-rows-[3.25rem_2.75rem] max-[720px]:gap-0 ${mode === "create" ? "pointer-events-none !h-0 !min-h-0 !border-0 !bg-transparent !p-0" : "h-(--frank-header-height) min-h-(--frank-header-height) border-line bg-panel px-6 py-0 max-[720px]:!h-24 max-[720px]:!min-h-24 max-[720px]:px-3"}`}>
    {/* The start screen shows its own centred lockup. */}
    <button className={`app-brand frank-brand-button z-10 flex min-w-0 shrink-0 origin-top-left items-center justify-self-start gap-2 border-0 bg-transparent py-1.5 transition-[top,left] duration-[320ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none ${mode === "create" ? "invisible fixed top-[clamp(28px,5vh,64px)] left-[clamp(28px,5.5vw,96px)]" : "fixed top-3 left-6 max-[720px]:relative max-[720px]:top-auto max-[720px]:left-auto max-[720px]:col-start-1 max-[720px]:row-start-1"}`} aria-label="News Metro" type="button" onClick={onHome}>
      {/* Front Page mark: the 16-px cut below 32 px, the full drawing above. */}
      <img className={`newsmetro-mark shrink-0 transition-[width,height] duration-[320ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none ${mode === "create" ? "size-[34px] max-[720px]:size-7" : "size-[22px]"}`} src={mode === "create" ? "/brand/newsmetro-symbol-blue.svg" : "/brand/newsmetro-symbol-small-blue.svg"} alt="" aria-hidden="true" />
      <h1 className={`m-0 font-editorial leading-tight font-bold tracking-tight whitespace-nowrap transition-[font-size] duration-[320ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none ${mode === "create" ? "block text-[30px] max-[720px]:text-[25px]" : "text-[21px] max-[720px]:hidden"}`}>News Metro</h1>
    </button>
    {mode !== "create" ? <nav className={`app-navigation absolute top-1/2 left-1/2 z-10 min-w-0 -translate-x-1/2 -translate-y-1/2 max-[720px]:static max-[720px]:col-span-3 max-[720px]:col-start-1 max-[720px]:row-start-2 max-[720px]:w-full max-[720px]:translate-x-0 max-[720px]:translate-y-0 ${editing ? "is-editing" : ""}`} aria-label="Map journey">
      <div className={`primary-destinations grid items-center gap-0 bg-transparent p-0 transition-[grid-template-columns] duration-[320ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none ${editing
        ? "grid-cols-[84px_140px_84px_84px] max-[720px]:grid-cols-[1fr_1.45fr_1fr_1fr]"
        : "grid-cols-[84px_0px_84px_84px] max-[720px]:grid-cols-[1fr_0fr_1fr_1fr]"}`}>
        <button className={destination} type="button" aria-current={mode === "read" ? "page" : undefined} onClick={() => go("read")}>Read</button>
        <div className={`editor-navigation-slot min-w-0 transition-opacity duration-200 motion-reduce:transition-none ${editing ? "visible opacity-100" : "invisible opacity-0"}`} inert={!editing} aria-hidden={!editing}>
          <details className="editor-navigation relative" ref={editorRef}>
            <summary className="flex min-h-[38px] cursor-pointer list-none items-center justify-center gap-2 overflow-hidden rounded-none border-0 bg-transparent px-2 py-1.5 text-[13px] whitespace-nowrap text-ink shadow-[inset_0_-2px_var(--ink)] max-[720px]:gap-1 max-[720px]:px-1 max-[720px]:text-xs pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden" aria-current={editing ? "page" : undefined}>
              <span>Edit<span className="px-0.5">.</span><strong className="font-semibold">{context ? "Context" : "Routes"}</strong></span><span aria-hidden="true">⌄</span>
            </summary>
            <div className="editor-navigation-menu absolute top-[calc(100%+8px)] left-1/2 z-50 w-[246px] -translate-x-1/2 rounded-[3px] border border-line bg-panel p-1 shadow-popover" role="group" aria-label="Map editors">
              <button className={menuAction} type="button" disabled={busy} aria-pressed={context} onClick={() => go("frame")}><span>Context</span><small>Meaning, scopes, resolution</small>{context ? <span className="absolute top-3 right-3" aria-hidden="true">✓</span> : null}</button>
              <button className={menuAction} type="button" disabled={busy || !frameLocked || frameDirty} aria-pressed={!context} onClick={() => go("connect")}><span>Routes</span><small>{frameDirty || !frameLocked ? "Save context to continue" : "Find and draw connections"}</small>{!context ? <span className="absolute top-3 right-3" aria-hidden="true">✓</span> : null}</button>
            </div>
          </details>
        </div>
        <button className={destination} type="button" aria-current={mode === "explore" ? "page" : undefined}
          disabled={!frameLocked || frameDirty || !trackCount || busy}
          title={!frameLocked || frameDirty ? "Finish your context and routes to explore the map" : !trackCount ? "Add a route to explore the map" : undefined}
          onClick={() => go("explore")}>Explore</button>
        <button className={destination} type="button" aria-current={mode === "present" ? "page" : undefined}
          disabled={!frameLocked || frameDirty || !trackCount || busy}
          title={!frameLocked || frameDirty ? "Finish your context and routes to present the map" : !trackCount ? "Add a route to present the map" : undefined}
          onClick={() => go("present")}>Present</button>
      </div>
    </nav> : null}
    {/* Frank's signature signs off on the right, apart from the product mark. */}
    {mode !== "create" ? <img className="frank-signature col-start-3 row-start-1 mr-12 h-5 w-9 self-center justify-self-end object-contain opacity-70 max-[720px]:hidden" src="/frank-signature.svg" alt="" aria-hidden="true" /> : null}
    {mode !== "create" ? <HowItWorksDialog /> : null}
  </header>;
}
