import { classes, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { startMotion } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { useForwardedRef } from "../field/use-ref-callback.js";
import { runningDotsTimeline } from "./running-dots.js";

/** Default spoken value: a whole percentage. */
function percent(current: number, low: number, high: number): string {
  return `${Math.round(((current - low) / (high - low || 1)) * 100)}%`;
}

export interface ProgressBarProps extends Omit<ComponentPropsWithRef<"div">, "children" | "role"> {
  /** Progress so far. Ignored while `indeterminate`. */
  value?: number;
  /** The default is 0. */
  min?: number;
  /** The default is 100. */
  max?: number;
  /** The five running dots, for work with an unknown wait time that does not block input. */
  indeterminate?: boolean;
  /** The work is paused: the bar dims to half opacity. */
  paused?: boolean;
  /** The work failed: the fill is hidden. Say what went wrong, and how to retry, in nearby text. */
  error?: boolean;
  /** Spoken state while paused. The default is "Paused". */
  pausedLabel?: string;
  /** Spoken state on error. The default is "Error". */
  errorLabel?: string;
  /** Formats the spoken value. The default is a whole percentage. */
  formatValue?: (value: number, min: number, max: number) => string;
}

/**
 * Metro progress bar. Determinate: a 6 px track with a solid accent fill. Indeterminate: five dots that rush in
 * from the start edge, drift slowly through the middle and rush out at the end edge, 167 ms apart, looping every
 * 3.917 s. Each dot follows the Metro motion curve, mirrored in right-to-left layouts and shown still with reduced
 * motion. `paused` dims the fill and `error` hides it. A native `<progress>` carries the semantics; name it with
 * `aria-label` or `aria-labelledby`.
 */
export function ProgressBar({
  value = 0,
  min = 0,
  max = 100,
  indeterminate = false,
  paused = false,
  error = false,
  pausedLabel = "Paused",
  errorLabel = "Error",
  formatValue = percent,
  className,
  style,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  ...props
}: ProgressBarProps): ReactElement {
  const low = Number.isFinite(min) ? min : 0;
  const upper = Number.isFinite(max) ? max : 100;
  const high = Number.isFinite(upper - low) ? Math.max(low, upper) : low;
  const clamped = Math.min(high, Math.max(low, Number.isNaN(value) ? low : value));
  const extent = high - low || 1;
  // Error and paused replace the running dots with the (dimmed or empty) determinate bar.
  const state = error ? "error" : paused ? "paused" : indeterminate ? "indeterminate" : "determinate";
  const running = state === "indeterminate";
  const spoken = running ? undefined : formatValue(clamped, low, high);
  const valueText =
    state === "error" ? errorLabel : state === "paused" ? `${pausedLabel}${spoken ? `, ${spoken}` : ""}` : spoken;

  const bar = useRef<HTMLDivElement | null>(null);
  const attach = useForwardedRef(ref, bar);
  const reduced = usePrefersReducedMotion();
  const merged: MetroStyle = {
    ...style,
    "--metro-progress-value": (clamped - low) / extent,
  };

  useLayoutEffect(() => {
    const element = bar.current;
    if (!running || reduced || !element) return;
    const timeline = runningDotsTimeline();
    const animations: MotionPlayback[] = [];
    const group = element.querySelector(".metro-progress-bar-dots");
    if (group) animations.push(startMotion(group, timeline.group, timeline.timing));
    element.querySelectorAll(".metro-progress-bar-slot").forEach((slot, index) => {
      const frames = timeline.slots[index];
      if (frames) animations.push(startMotion(slot, frames, timeline.timing));
    });
    element.querySelectorAll(".metro-progress-bar-dot").forEach((dot, index) => {
      const frames = timeline.dots[index];
      if (frames) animations.push(startMotion(dot, frames, timeline.timing));
    });
    return () => {
      for (const animation of animations) animation.cancel();
    };
  }, [running, reduced]);

  return (
    <div
      {...props}
      ref={attach}
      data-state={state}
      data-reduced-motion={reduced ? true : undefined}
      style={merged}
      className={classes("metro-progress-bar", className)}
    >
      {/* The native element carries the semantics; the drawing beside it is presentational. */}
      <progress
        className="metro-visually-hidden"
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-valuetext={valueText}
        {...(running ? {} : { value: clamped - low, max: extent })}
      />
      {running ? (
        <div className="metro-progress-bar-dots" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((dot) => (
            <span key={dot} className="metro-progress-bar-slot">
              <span className="metro-progress-bar-dot" />
            </span>
          ))}
        </div>
      ) : (
        <div className="metro-progress-bar-indicator" aria-hidden="true" />
      )}
    </div>
  );
}
