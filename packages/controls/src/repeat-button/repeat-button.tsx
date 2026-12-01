import { classes } from "@nmnmcc/metro-core";
import type { ReactElement } from "react";

import { Button } from "../button/button.js";
import type { ButtonProps } from "../button/button.js";
import { usePressRepeat } from "./use-press-repeat.js";

export interface RepeatButtonProps extends Omit<ButtonProps, "onClick"> {
  /** Time in ms between the press and the first repeat. The default is 250. */
  delay?: number;
  /** Time in ms between repeats. The default is 250. */
  interval?: number;
  /** Runs on press, then repeatedly while the button stays pressed. `count` is 1, 2, 3, … */
  onRepeat: (count: number) => void;
}

// Start handlers honor preventDefault. Release handlers still need to end an existing hold.
function withRepeat<E>(consumer: ((event: E) => void) | undefined, repeat: (event: E) => void): (event: E) => void {
  return (event) => {
    consumer?.(event);
    repeat(event);
  };
}

/**
 * A `Button` that acts on press and keeps acting while held (`usePressRepeat`): for steppers and other controls
 * where the user holds a button to keep going. Shows the pressed (inverted) state while it is acting.
 */
export function RepeatButton({
  delay,
  interval,
  onRepeat,
  disabled,
  className,
  ...props
}: RepeatButtonProps): ReactElement {
  const ariaDisabled = props["aria-disabled"];
  const { pressed, handlers } = usePressRepeat({
    onRepeat,
    ...(delay !== undefined && { delay }),
    ...(interval !== undefined && { interval }),
    disabled: disabled === true || ariaDisabled === true || ariaDisabled === "true",
  });
  return (
    <Button
      {...props}
      {...handlers}
      onPointerDown={withRepeat(props.onPointerDown, handlers.onPointerDown)}
      onPointerMove={withRepeat(props.onPointerMove, handlers.onPointerMove)}
      onPointerUp={withRepeat(props.onPointerUp, handlers.onPointerUp)}
      onPointerCancel={withRepeat(props.onPointerCancel, handlers.onPointerCancel)}
      onLostPointerCapture={withRepeat(props.onLostPointerCapture, handlers.onLostPointerCapture)}
      onKeyDown={withRepeat(props.onKeyDown, handlers.onKeyDown)}
      onKeyUp={withRepeat(props.onKeyUp, handlers.onKeyUp)}
      onBlur={withRepeat(props.onBlur, handlers.onBlur)}
      disabled={disabled}
      data-metro-press="managed"
      data-pressed={pressed || undefined}
      className={classes("metro-repeat-button", className)}
    />
  );
}
