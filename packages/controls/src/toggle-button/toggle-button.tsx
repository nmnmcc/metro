import { classes } from "@nmnmcc/metro-core";
import { Toggle } from "@ui-sdk/react/toggle";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { withDisabledClick } from "../button/disabled-click.js";

export interface ToggleButtonProps extends Omit<ComponentPropsWithRef<"button">, "onChange"> {
  /** Whether the button is on. Pass it with `onPressedChange` to control the state. */
  pressed?: boolean;
  /** The starting state when the button controls itself. */
  defaultPressed?: boolean;
  /** Runs with the new state when the user turns the button on or off. */
  onPressedChange?: (pressed: boolean) => void;
}

/**
 * A Metro button that stays on or off, exposed as `aria-pressed`. On fills it with the accent color; pressing it
 * still inverts it to the pressed colors. `aria-disabled="true"` keeps it focusable but inactive.
 */
export function ToggleButton({
  pressed,
  defaultPressed = false,
  onPressedChange,
  onClick,
  className,
  style,
  disabled = false,
  "aria-disabled": ariaDisabled,
  type = "button",
  value,
  ...props
}: ToggleButtonProps): ReactElement {
  const focusableWhenDisabled = !disabled && (ariaDisabled === true || ariaDisabled === "true");
  return (
    <Toggle
      {...props}
      {...(pressed === undefined ? { defaultPressed } : { pressed })}
      {...(style === undefined ? {} : { style })}
      disabled={disabled || focusableWhenDisabled}
      focusableWhenDisabled={focusableWhenDisabled}
      // Pass only the new state; the library's second argument is not part of this API.
      onPressedChange={(next) => onPressedChange?.(next)}
      onClick={withDisabledClick(onClick)}
      render={({ children, ...button }) => (
        <button {...button} type={type} value={value}>
          {children}
        </button>
      )}
      className={classes("metro-target", "metro-press", "metro-button", "metro-toggle-button", className)}
    />
  );
}
