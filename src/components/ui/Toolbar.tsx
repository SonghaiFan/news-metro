import { createContext, useContext } from "react";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode, Ref } from "react";
import {
  TOOLBAR_ACTION,
  TOOLBAR_ACTIONS,
  TOOLBAR_ACTIONS_FLOATING,
  TOOLBAR_ACTION_FLOATING,
  TOOLBAR_ACTION_STATIC,
  TOOLBAR_ACTIONS_PRESENT,
  TOOLBAR_CONTEXT,
  TOOLBAR_CONTEXT_DEFAULT,
  TOOLBAR_CONTEXT_PRESENT,
  TOOLBAR_GROUP,
  TOOLBAR_ICON_ACTION,
  TOOLBAR_ICON_WIDE_ACTION,
  TOOLBAR_RULE,
  TOOLBAR_SHELL,
  TOOLBAR_SHELL_CANVAS,
  TOOLBAR_SHELL_HOST,
  TOOLBAR_SHELL_PRESENT,
  TOOLBAR_SHELL_SLOT,
  TOOLBAR_TEXT_ACTION,
  cx,
} from "./tokens";

/**
 * Where the toolbar ends up on screen. The toolbar is portaled into a host
 * elsewhere in the document, so it cannot read its placement from its own DOM
 * ancestors — the surface that owns the host publishes it here instead. This
 * replaces the `.metro-map-controls-slot .metro-toolbar` and
 * `.mode-present .metro-toolbar` descendant selectors.
 */
export type ToolbarPlacement = {
  /** Seated in the map header slot rather than floating over the canvas. */
  slot?: boolean;
  /** Floating in the workspace toolbar host, which is the usual case. */
  floating?: boolean;
  /** Present mode, where the toolbar is a panel beside the exportable card. */
  presenting?: boolean;
};

const PlacementContext = createContext<ToolbarPlacement>({});
export const ToolbarPlacementProvider = PlacementContext.Provider;
export const useToolbarPlacement = () => useContext(PlacementContext);

export function Toolbar({ children, className, label, ...rest }: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  label: string;
}) {
  const { floating, presenting, slot } = useToolbarPlacement();
  return <div
    // The class name is kept as the hook for `.metro-toolbar select`.
    className={cx(
      "metro-toolbar",
      TOOLBAR_SHELL,
      presenting ? TOOLBAR_SHELL_PRESENT
        : floating ? TOOLBAR_SHELL_HOST
          : slot ? TOOLBAR_SHELL_SLOT : TOOLBAR_SHELL_CANVAS,
      className,
    )}
    role="toolbar"
    aria-label={label}
    {...rest}
  >{children}</div>;
}

/** The leading identity of the toolbar: what this map is, and how much of it is in view. */
export function ToolbarContext({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const { presenting } = useToolbarPlacement();
  return <div className={cx(
    "metro-toolbar-context",
    TOOLBAR_CONTEXT,
    presenting ? TOOLBAR_CONTEXT_PRESENT : TOOLBAR_CONTEXT_DEFAULT,
    className,
  )} {...rest}>{children}</div>;
}

/** The trailing, horizontally scrollable run of controls. */
export function ToolbarActions({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const { floating, presenting } = useToolbarPlacement();
  return <div className={cx(
    "metro-toolbar-actions",
    TOOLBAR_ACTIONS,
    (floating || presenting) && TOOLBAR_ACTIONS_FLOATING,
    presenting && TOOLBAR_ACTIONS_PRESENT,
    className,
  )} {...rest}>{children}</div>;
}

/** Binds controls that act on the same thing, so they read as one unit. */
export function ToolbarGroup({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(TOOLBAR_GROUP, className)} {...rest}>{children}</div>;
}

export function ToolbarRule() {
  return <span className={TOOLBAR_RULE} aria-hidden="true" />;
}

export type ToolbarButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  /** "icon" is a square glyph control; "iconWide" hugs a glyph set beside a word. */
  variant?: "text" | "icon" | "iconWide";
  type?: "button" | "submit" | "reset";
  ref?: Ref<HTMLButtonElement>;
};

/**
 * A control inside the map toolbar. Pressed state is read from `aria-pressed`,
 * so the accessible state and the highlight can never disagree.
 */
export function ToolbarButton({ className, type = "button", variant = "text", ...rest }: ToolbarButtonProps) {
  const { floating, presenting } = useToolbarPlacement();
  return <button
    className={cx(
      TOOLBAR_ACTION,
      floating || presenting ? TOOLBAR_ACTION_FLOATING : TOOLBAR_ACTION_STATIC,
      variant === "text" && TOOLBAR_TEXT_ACTION,
      variant === "icon" && TOOLBAR_ICON_ACTION,
      variant === "iconWide" && TOOLBAR_ICON_WIDE_ACTION,
      className,
    )}
    type={type}
    {...rest}
  />;
}
