import { ProgressBar } from "@nmnmcc/metro-controls";
import { classes } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement } from "react";

export interface ProgressIndicatorProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** Status text naming the current task. Also the progress bar's accessible name. */
  text?: string;
  /** Progress from 0 to 1. Leave it out (or `null`) while the duration is unknown. */
  value?: number | null;
  /** Shows the running dots even when a value is set. */
  indeterminate?: boolean;
  /** The default is `true`. */
  visible?: boolean;
  /** Accessible name when there is no text. The default is "Progress". */
  label?: string;
}

/**
 * Progress in the phone status bar: status text with five accent dots running across the top edge while the
 * duration is unknown, or a thin accent bar for a known value.
 */
export function ProgressIndicator({
  text,
  value,
  indeterminate,
  visible = true,
  label = "Progress",
  className,
  ...props
}: ProgressIndicatorProps): ReactElement | null {
  if (!visible) return null;
  const determinate = !indeterminate && typeof value === "number" && Number.isFinite(value);
  const status = text?.trim() ?? "";
  return (
    <div {...props} className={classes("metro-progress-indicator", className)}>
      <ProgressBar
        className="metro-progress-indicator-track"
        aria-label={status.length > 0 ? status : label}
        max={1}
        value={determinate ? value : 0}
        indeterminate={!determinate}
      />
      {status && (
        <span className="metro-progress-indicator-text" aria-hidden="true" dir="auto">
          {text}
        </span>
      )}
    </div>
  );
}
