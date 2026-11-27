import { classes, usePrefersReducedMotion, useSize } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, durations, startMotion, useMotionChange } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { useForwardedRef } from "../field/use-ref-callback.js";
import { dotMetrics, runningDotsTimeline } from "./running-dots.js";

/** Default spoken value: a whole percentage. */
function percent(current: number, low: number, high: number): string {
  return `${Math.round(((current - low) / (high - low || 1)) * 100)}%`;
}

export interface ProgressBarProps extends Omit<ComponentPropsWithRef<"div">, "children" | "role"> {
  /** Progress so far. Ignored while `indeterminate`. */
  value?: number;
  /** Defaults to 0. */
  min?: number;
  /** Defaults to 100. */
  max?: number;
  /** The five running dots, for work of unknown length that does not block input (METRO.md §6.3). */
  indeterminate?: boolean;
  /** The work is paused: the bar dims to half opacity. */
  paused?: boolean;
  /** The work failed: the fill is hidden. Say what went wrong, and how to retry, in nearby text. */
  error?: boolean;
  /** Spoken state while paused. Defaults to "Paused". */
  pausedLabel?: string;
  /** Spoken state on error. Defaults to "Error". */
  errorLabel?: string;
  /** Formats the spoken value. Defaults to a whole percentage. */
  formatValue?: (value: number, min: number, max: number) => string;
}

/**
 * Metro progress bar. Determinate: a 6px track with a solid accent fill. Indeterminate: five dots that rush in
 * from the start edge, drift slowly through the middle and rush out at the end edge, 167 ms apart, looping every
 * 3.917 s — driven by Motion so every dot follows the exact curve; mirrored in right-to-left
 * layouts and shown still with reduced motion. `paused` dims the fill and `error` hides it. A native `<progress>`
 * carries the semantics; name it with `aria-label` or `aria-labelledby`.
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
  const clamped = Math.min(max, Math.max(min, value));
  const fraction = max > min ? (clamped - min) / (max - min) : 0;
  // Error and paused replace the running dots with the (dimmed or empty) determinate bar.
  const state = error ? "error" : paused ? "paused" : indeterminate ? "indeterminate" : "determinate";
  const running = state === "indeterminate";
  const spoken = running ? undefined : formatValue(clamped, min, max);
  const valueText =
    state === "error" ? errorLabel : state === "paused" ? `${pausedLabel}${spoken ? `, ${spoken}` : ""}` : spoken;

  const bar = useRef<HTMLDivElement | null>(null);
  const indicator = useRef<HTMLDivElement | null>(null);
  useMotionChange(indicator, fraction, (element, next, previous) =>
    startMotion(element, [{ inlineSize: `${previous * 100}%` }, { inlineSize: `${next * 100}%` }], {
      duration: durations.standard,
      easing: curves.decelerate,
    }),
  );
  const opacity = state === "paused" ? 0.5 : state === "error" ? 0 : 1;
  useMotionChange(indicator, opacity, (element, next, previous) =>
    startMotion(element, [{ opacity: previous }, { opacity: next }], { duration: 250 }),
  );
  const attach = useForwardedRef(ref, bar);
  const { width } = useSize(bar);
  const reduced = usePrefersReducedMotion();
  const { diameter, gap } = dotMetrics(width);
  const merged: MetroStyle = {
    ...style,
    "--metro-progress-value": fraction,
    "--metro-progress-dot": `${diameter}px`,
    "--metro-progress-dot-gap": `${gap}px`,
  };

  useLayoutEffect(() => {
    const element = bar.current;
    if (!running || reduced || !element || width <= 0) return;
    const sign = getComputedStyle(element).direction === "rtl" ? -1 : 1;
    const timeline = runningDotsTimeline(width, sign);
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
  }, [running, reduced, width]);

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
        className="metro-progress-native"
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-valuetext={valueText}
        {...(running ? {} : { value: clamped - min, max: max - min || 1 })}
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
        <div ref={indicator} className="metro-progress-bar-indicator" aria-hidden="true" />
      )}
    </div>
  );
}
