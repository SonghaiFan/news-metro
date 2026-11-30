"use client";

import { useRef } from "react";

// What the map means, and how to work it. Nothing about the four steps:
// the header names them with live state on every screen inside the app, and
// the start screen states them once with a line each, so repeating them here
// would be the third telling of the same four words.
const READING = [
  ["Left to right", "Publication time."],
  ["Up and down", "Topic. Articles about similar things sit closer together; a Timeline route flattens this axis."],
  ["A numbered circle", "Several articles overlapping at this zoom. Change resolution in the Context editor to separate them."],
  ["Routes", "Suggestions based on timing and similarity. They do not claim that one article caused another."],
];

const DOING = [
  ["Define context", "Rectangle and Lasso select scopes. The frame encloses all scopes; resolution groups articles and semantic Y positions them."],
  ["Draw a route", "Click stations in travel order, then press Enter."],
  ["Travel", "Click a station to travel to it. Double-click to read its articles."],
];

const SHORTCUTS = [
  ["Enter", "Create the route from the stops you have clicked"],
  ["Backspace", "Remove the last stop while drawing"],
  ["Esc", "Cancel the route you are drawing, or close an article"],
  ["← →", "Move between the articles at one station"],
  ["Home / End", "Hide or fully open the article list from its divider"],
];

const HEADING = "mt-5 text-[13px] font-semibold text-muted";
const ROW = "grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-ink/15 py-2 text-sm leading-relaxed max-[520px]:grid-cols-1";

// Nielsen #10: help is one click away, short, and written for readers.
export function HowItWorksDialog({ home = false } = {}) {
  const dialogRef = useRef(null);
  const buttonRef = useRef(null);
  const close = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    buttonRef.current?.focus();
  };
  const open = () => {
    const dialog = dialogRef.current;
    if (!dialog?.open) dialog?.showModal();
    requestAnimationFrame(() => {
      const card = dialog?.querySelector(".help-card");
      if (card) card.scrollTop = 0;
    });
  };

  return <>
    <button
      ref={buttonRef}
      className={home
        ? "help-button absolute top-[clamp(28px,4vh,52px)] right-[clamp(28px,4vw,76px)] z-[60] border-0 bg-transparent p-0 font-sans text-[16px] text-ink hover:underline hover:underline-offset-4"
        : "help-button col-start-3 row-start-1 grid size-8 min-h-8 min-w-8 shrink-0 place-items-center self-center justify-self-end whitespace-nowrap rounded-full border border-line bg-transparent p-0 font-sans text-base text-muted no-underline hover:border-ink pointer-coarse:size-11"}
      type="button"
      aria-haspopup="dialog"
      onClick={open}
      aria-label={home ? "About News Metro" : "Reading the map"} title={home ? "About News Metro" : "Reading the map"}
    ><span aria-hidden="true">{home ? "About" : "?"}</span></button>
    <dialog
      className="help-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100%-2rem))] max-w-none overflow-hidden rounded-[3px] border-0 bg-panel p-0 font-sans text-ink shadow-popover backdrop:bg-black/25 backdrop:backdrop-blur-sm max-[720px]:max-h-[calc(100dvh-1rem)] max-[720px]:w-[calc(100%-1rem)]"
      ref={dialogRef}
      aria-labelledby="help-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="help-card max-h-[calc(100dvh-2rem)] overflow-auto border-0 bg-panel p-7 shadow-none max-[720px]:max-h-[calc(100dvh-1rem)] max-[720px]:p-4">
        <header className="flex items-start justify-between gap-4 border-b border-line pb-3">
          <div>
            <span className="text-[0.6rem] font-bold tracking-[0.14em] text-muted uppercase">Guide</span>
            <h2 id="help-dialog-title" className="mt-1.5 font-serif text-[1.5rem] leading-none font-semibold text-ink">
              Reading the map
            </h2>
          </div>
          <button
            type="button"
            className="shrink-0 border-0 bg-transparent text-[0.68rem] font-bold text-muted underline underline-offset-4 hover:text-ink"
            onClick={close}
          >Close</button>
        </header>

        <h3 className={HEADING}>What the picture means</h3>
        <dl className="m-0 mt-1.5">
          {READING.map(([term, copy]) => <div key={term} className={ROW}>
            <dt className="m-0 font-bold text-ink">{term}</dt>
            <dd className="m-0 text-muted">{copy}</dd>
          </div>)}
        </dl>

        <h3 className={HEADING}>Working it</h3>
        <dl className="m-0 mt-1.5">
          {DOING.map(([term, copy]) => <div key={term} className={ROW}>
            <dt className="m-0 font-bold text-ink">{term}</dt>
            <dd className="m-0 text-muted">{copy}</dd>
          </div>)}
        </dl>

        <h3 className={HEADING}>Keyboard</h3>
        <dl className="m-0 mt-1.5">
          {SHORTCUTS.map(([keys, copy]) => <div key={keys} className={ROW}>
            <dt className="m-0">
              <kbd className="border border-ink/25 px-1.5 py-0.5 font-mono text-[0.68rem] text-ink">{keys}</kbd>
            </dt>
            <dd className="m-0 text-muted">{copy}</dd>
          </div>)}
        </dl>
      </div>
    </dialog>
  </>;
}
