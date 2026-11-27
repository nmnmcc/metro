import { classes } from "@nmnmcc/metro-core";
import type { ReactElement } from "react";
import { Button } from "../button/button.js";
import type { ButtonProps } from "../button/button.js";
import { usePressRepeat } from "./use-press-repeat.js";

export interface RepeatButtonProps extends Omit<ButtonProps, "onClick"> {
  /** Time in ms between the press and the first repeat. Defaults to 250. */
  delay?: number;
  /** Time in ms between repeats. Defaults to 250. */
  interval?: number;
  /** Called on press, then repeatedly while the button stays pressed. `count` is 1, 2, 3, … */
  onRepeat: (count: number) => void;
}

/**
 * A `Button` that acts on press and keeps acting while held (`usePressRepeat`): for steppers and other controls
 * where the user holds a button to keep going. Shows the pressed (inverted) state for the whole hold.
 */
export function RepeatButton({
  delay,
  interval,
  onRepeat,
  disabled,
  className,
  ...props
}: RepeatButtonProps): ReactElement {
  const { pressed, handlers } = usePressRepeat({
    onRepeat,
    ...(delay !== undefined && { delay }),
    ...(interval !== undefined && { interval }),
    ...(disabled !== undefined && { disabled }),
  });
  return (
    <Button
      {...props}
      {...handlers}
      disabled={disabled}
      data-pressed={pressed || undefined}
      className={classes("metro-repeat-button", className)}
    />
  );
}
