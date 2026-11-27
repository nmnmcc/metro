import { classes, useControllableState } from "@nmnmcc/metro-core";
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
  type = "button",
  ...props
}: ToggleButtonProps): ReactElement {
  const [on, setOn] = useControllableState({ value: pressed, defaultValue: defaultPressed, onChange: onPressedChange });
  return (
    <button
      {...props}
      type={type}
      aria-pressed={on}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOn(!on);
      }}
      className={classes("metro-target", "metro-press", "metro-button", "metro-toggle-button", className)}
    />
  );
}
