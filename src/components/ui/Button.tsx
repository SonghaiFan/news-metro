import type { ButtonHTMLAttributes, Ref } from "react";
import {
  COMPACT_PRIMARY_ACTION,
  COMPACT_SECONDARY_ACTION,
  DANGER_ACTION,
  ICON_ACTION,
  OPTION_ROW,
  PRIMARY_ACTION,
  QUIET_ACTION,
  SECONDARY_ACTION,
  SMALL_ACTION,
  cx,
} from "./tokens";

const VARIANTS = {
  primary: PRIMARY_ACTION,
  secondary: SECONDARY_ACTION,
  compactPrimary: COMPACT_PRIMARY_ACTION,
  compactSecondary: COMPACT_SECONDARY_ACTION,
  danger: DANGER_ACTION,
  quiet: QUIET_ACTION,
  small: SMALL_ACTION,
  icon: ICON_ACTION,
  option: OPTION_ROW,
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  variant?: ButtonVariant;
  /** Defaults to "button" so a control inside a form never submits by accident. */
  type?: "button" | "submit" | "reset";
  ref?: Ref<HTMLButtonElement>;
};

/**
 * The one button. `variant` selects a role from the shared token set, so the
 * appearance of every action is defined in one place instead of being repeated
 * as utility strings or inherited from a descendant selector in CSS.
 */
export function Button({ className, type = "button", variant = "secondary", ...rest }: ButtonProps) {
  return <button className={cx(VARIANTS[variant], className)} type={type} {...rest} />;
}
