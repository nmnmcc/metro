import { classes } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { withDisabledClick } from "./disabled-click.js";

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  /** `accent` fills the button with the accent color for the page's main action. */
  variant?: "default" | "accent";
}

/**
 * Metro push button: square corners, a 2 px border and a semibold 14 px label. It inverts to the pressed colors and
 * shrinks slightly while pressed. `type` defaults to `"button"`. `aria-disabled="true"` keeps it focusable but inactive.
 */
export function Button({
  variant = "default",
  type = "button",
  className,
  onClick,
  ...props
}: ButtonProps): ReactElement {
  return (
    <button
      {...props}
      type={type}
      onClick={withDisabledClick(onClick)}
      className={classes(
        "metro-target",
        "metro-press",
        "metro-button",
        variant === "accent" && "metro-button--accent",
        className,
      )}
    />
  );
}
