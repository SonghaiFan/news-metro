// Shared Tailwind roles. Keep complete utility names here so Tailwind can scan
// them; compose these in JSX instead of adding selector overrides in CSS.
//
// These are the raw strings. Prefer the components in this directory
// (`Button`, `Toolbar`) — they own the element semantics as well as the paint.
// Reach for a constant directly only when styling an element the components do
// not cover yet.

export type ClassValue = string | false | null | undefined | (string | false | null | undefined)[];

export function cx(...classes: ClassValue[]): string {
  return classes.flat().filter((value): value is string => Boolean(value)).join(" ");
}

export const LABEL = "text-xs leading-normal font-semibold tracking-normal normal-case text-muted";
export const TITLE = "m-0 font-editorial text-[22px] leading-tight font-bold tracking-tight text-ink";
export const LEAD = "text-sm leading-relaxed text-muted";
export const NOTE = "text-xs leading-normal text-muted";
export const NUMERAL = `${LABEL} tabular-nums`;
const ACTION = "flex min-h-10 items-center justify-center gap-3 rounded-[3px] border-0 px-4 py-2.5 text-center text-sm leading-snug font-semibold normal-case tracking-normal transition-colors disabled:cursor-default disabled:opacity-40";
export const PRIMARY_ACTION = `${ACTION} w-full bg-ink text-white enabled:hover:bg-[#353535]`;
export const SECONDARY_ACTION = `${ACTION} w-full bg-control text-ink enabled:hover:bg-[#e2e2e0]`;
export const OPTION_ROW = "flex w-full items-center justify-between gap-3 border-0 bg-transparent px-0 py-3 text-left text-ink enabled:hover:text-accent-deep disabled:opacity-40 [&_strong]:text-sm [&_strong]:font-semibold [&_small]:text-xs [&_small]:leading-relaxed";
export const QUIET_ACTION = "shrink-0 border-0 bg-transparent p-1.5 text-[13px] font-medium text-accent-deep";
export const SMALL_ACTION = "min-h-8 shrink-0 rounded-[3px] border-0 bg-control px-2.5 py-1.5 text-[13px] font-medium text-ink disabled:opacity-40 pointer-coarse:min-h-11";
export const TEXT_INPUT = "w-full min-h-9 rounded-[3px] border border-line bg-panel px-2.5 py-2 text-sm text-ink placeholder:text-muted pointer-coarse:min-h-11";
export const READOUT = "font-sans text-[13px] leading-normal font-medium text-ink tabular-nums";
export const INSPECTOR_HEADER = "border-0 px-5 pt-5 pb-4";
export const INSPECTOR_FOOTER = "sticky bottom-0 z-[2] mt-auto grid gap-1.5 border-t border-line bg-panel px-4 py-3";
export const ICON_ACTION = "grid size-8 shrink-0 place-items-center rounded-[3px] border-0 bg-transparent p-0 text-ink enabled:hover:bg-control disabled:opacity-40 pointer-coarse:size-11";

export const COMPACT_PRIMARY_ACTION = `${ACTION} bg-ink text-white enabled:hover:bg-[#353535]`;
export const COMPACT_SECONDARY_ACTION = `${ACTION} bg-control text-ink enabled:hover:bg-[#e2e2e0]`;
export const DANGER_ACTION = `${ACTION} bg-red-700 text-white enabled:hover:bg-red-800`;

// Map-toolbar roles. These reproduce what `.metro-toolbar button` and
// `.icon-button` used to paint from canvas-editorial.css and interface.css, so
// a toolbar control now reads its own appearance at the call site.
// Inline padding is left to the variants below rather than set here and
// overridden: Tailwind emits every utility as `important` while the legacy
// sheets are loaded, so two `padding-inline` utilities on one element would be
// decided by stylesheet order instead of by the variant.
export const TOOLBAR_ACTION = [
  "shrink-0 rounded-[3px] border-0 bg-transparent py-[.32rem]",
  "min-h-8",
  "font-sans text-[13px] leading-[normal] font-medium normal-case tracking-normal whitespace-nowrap text-ink",
  "transition-[color,background-color,transform] duration-[120ms]",
  "enabled:hover:bg-control enabled:active:scale-[.97]",
  "aria-pressed:bg-selected aria-pressed:text-accent-deep",
  "disabled:cursor-not-allowed disabled:opacity-[.28]",
].join(" ");
export const TOOLBAR_TEXT_ACTION = "px-[.52rem]";
// A square icon control, and the wider variant Present mode uses so the glyph
// can sit beside a word ("Map +") without the button holding a square footprint.
export const TOOLBAR_ICON_ACTION = "min-w-9 px-[.35rem]";
export const TOOLBAR_ICON_WIDE_ACTION = "min-w-8 px-[.45rem]";
export const TOOLBAR_GROUP = "flex shrink-0 items-center gap-[.18rem]";
export const TOOLBAR_RULE = "mx-[.18rem] h-[1.15rem] w-px shrink-0 bg-line";

// The toolbar shell has four placements, and each states its own COMPLETE set of
// the properties that differ. They are alternatives, never layered on top of each
// other: without `important`, two utilities for the same property are settled by
// stylesheet order, not by the order they appear in a class list. Only what is
// identical across all four belongs in the base.
export const TOOLBAR_SHELL = [
  "relative z-20 flex min-w-0 items-center justify-between overflow-y-hidden",
  "rounded-none border [backdrop-filter:none] [overscroll-behavior:contain]",
  // Between 801 and 900px the shell insets itself; below 800px it sits flush again.
  "max-[900px]:top-2 max-[900px]:left-2 max-[800px]:top-auto max-[800px]:left-auto",
  "[@media(prefers-reduced-transparency:reduce)]:bg-white",
].join(" ");
const SHELL_FLUSH = "w-full max-w-none overflow-x-hidden gap-4 border-toolbar-edge [box-shadow:var(--surface-shadow)] max-[900px]:max-w-[calc(100%-1rem)] max-[800px]:max-w-none";
// The floating chrome the workspace host used to paint onto its portaled child.
const SHELL_FLOATING = "pointer-events-auto h-auto w-max overflow-x-auto min-h-[2.6rem] border-[var(--drawer-edge)] bg-[var(--drawer-paper)] shadow-[4px_4px_0_rgba(23,25,22,.1)] max-[720px]:min-h-[2.65rem] max-[720px]:shadow-[0_8px_20px_rgba(23,25,22,.09)]";

/** Rendered inline, with no host around it — map previews and thumbnails. */
export const TOOLBAR_SHELL_CANVAS = `${SHELL_FLUSH} bg-panel pt-[.42rem] pr-[.65rem] pb-[.42rem] pl-[.8rem]`;
/** Seated in the map header slot, where the header already draws the rule below. */
export const TOOLBAR_SHELL_SLOT = `${SHELL_FLUSH} min-h-[2.7rem] border-b-0 bg-transparent px-[.45rem] py-[.25rem]`;
/** Floating over the canvas in the workspace: the usual working placement. */
export const TOOLBAR_SHELL_HOST = `${SHELL_FLOATING} max-w-full gap-4 pt-[.42rem] pr-[.65rem] pb-[.42rem] pl-[.8rem] max-[720px]:gap-[.35rem] max-[720px]:px-[.5rem] max-[720px]:py-[.25rem]`;
/** Present mode: a two-row panel sized to its content, floating beside the card. */
export const TOOLBAR_SHELL_PRESENT = `${SHELL_FLOATING} max-w-[calc(100vw-32px)] flex-wrap gap-[.65rem] px-[.85rem] py-[.65rem]`;

export const TOOLBAR_CONTEXT = [
  "flex min-w-0 flex-auto items-baseline overflow-hidden",
  "[&_strong]:font-sans [&_strong]:text-[.76rem]/[1] [&_strong]:font-semibold [&_strong]:whitespace-nowrap [&_strong]:text-ink",
  "[&_span]:overflow-hidden [&_span]:font-sans [&_span]:text-[.68rem] [&_span]:text-ellipsis [&_span]:whitespace-nowrap [&_span]:text-muted",
].join(" ");
export const TOOLBAR_CONTEXT_PRESENT = "flex-wrap gap-[.7rem]";
export const TOOLBAR_CONTEXT_DEFAULT = "gap-[.65rem]";

export const TOOLBAR_ACTIONS = "relative z-[1] flex min-w-0 flex-[0_1_auto] items-center justify-start gap-[.2rem] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
export const TOOLBAR_ACTIONS_PRESENT = "flex-wrap border-l border-line pl-[.6rem]";
/** In the floating host, narrow viewports push the controls to the trailing edge. */
export const TOOLBAR_ACTIONS_FLOATING = "max-[720px]:ml-auto max-[720px]:shrink-0 max-[720px]:overflow-visible";
/** Coarse pointers get a taller target. Split by placement rather than shared,
 *  because the floating host has its own narrow-viewport size below and the two
 *  would otherwise be decided by stylesheet order instead of by intent. */
export const TOOLBAR_ACTION_STATIC = "pointer-coarse:min-h-11";
/** Touch-sized controls in the floating host. Padding is stated per-axis so the
 *  media variant beats the base padding rather than racing the `p` shorthand,
 *  and the coarse-pointer height is scoped above 720px so it cannot collide
 *  with the narrow-viewport height below it. */
export const TOOLBAR_ACTION_FLOATING = "min-[721px]:pointer-coarse:min-h-11 max-[720px]:min-h-[2.65rem] max-[720px]:min-w-[2.65rem] max-[720px]:px-[.35rem] max-[720px]:py-[.35rem]";
