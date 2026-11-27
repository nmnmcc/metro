import { classes } from "@nmnmcc/metro-core";
import { Toggle } from "@ui-sdk/react/toggle";
import type { ComponentPropsWithRef, ReactElement } from "react";

export interface ToggleButtonProps extends Omit<ComponentPropsWithRef<"button">, "onChange"> {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
}

/** A button with checked (filled, inverted) and unchecked states, exposed as `aria-pressed`. */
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
      onPressedChange={(next) => onPressedChange?.(next)}
      onClick={(event) => {
        if (event.currentTarget.getAttribute("aria-disabled") === "true") {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.(event);
      }}
      render={({ children, ...button }) => (
        <button {...button} type={type} value={value}>
          {children}
        </button>
      )}
      className={classes("metro-target", "metro-press", "metro-button", "metro-toggle-button", className)}
    />
  );
}
