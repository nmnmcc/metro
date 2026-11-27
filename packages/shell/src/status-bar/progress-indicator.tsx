import { classes, useMetroDirection, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, durations, startMotion, useMotionChange } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

export interface ProgressIndicatorProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** Status text naming the current task. Also the progress bar's accessible name. */
  text?: string;
  /** Progress from 0 to 1. Leave it out (or `null`) while the duration is unknown. */
  value?: number | null;
  /** Shows the running dots even when a value is set. */
  indeterminate?: boolean;
  /** Defaults to `true`. */
  visible?: boolean;
  /** Accessible name when there is no text. Defaults to "Progress". */
  label?: string;
}

/**
 * Progress in the phone status bar: status text with five accent dots running across the top edge while the
 * duration is unknown, or a thin accent bar for a known value.
 */
export function ProgressIndicator({
  text,
  value,
  indeterminate = value === null || value === undefined,
  visible = true,
  label = "Progress",
  className,
  ...props
}: ProgressIndicatorProps): ReactElement | null {
  const determinate = !indeterminate && typeof value === "number";
  const amount = determinate ? Math.min(1, Math.max(0, value)) : 0;
  const fillStyle: MetroStyle = { "--metro-status-progress": `${amount * 100}%` };
  const track = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();
  const direction = useMetroDirection();
  useLayoutEffect(() => {
    const element = track.current;
    if (!element || !visible || !indeterminate || reduced) return;
    const sign = getComputedStyle(element).direction === "rtl" ? -1 : 1;
    const frames: Keyframe[] = [
      { offset: 0, translate: `${-2 * sign}% 0`, easing: curves.decelerate },
      { offset: 0.3, translate: `${40 * sign}% 0`, easing: curves.linear },
      { offset: 0.55, translate: `${60 * sign}% 0`, easing: curves.accelerate },
      { offset: 0.8, translate: `${102 * sign}% 0` },
      { offset: 1, translate: `${102 * sign}% 0` },
    ];
    const playbacks = Array.from(element.querySelectorAll(".metro-progress-indicator-dot"), (dot, index) =>
      startMotion(dot, frames, { duration: 3200, delay: index * 120, iterations: Infinity }),
    );
    return () => {
      for (const playback of playbacks) playback.cancel();
    };
  }, [visible, indeterminate, reduced, direction]);
  useMotionChange(fill, amount, (element, next, previous) =>
    startMotion(element, [{ inlineSize: `${previous * 100}%` }, { inlineSize: `${next * 100}%` }], {
      duration: durations.standard,
      easing: curves.decelerate,
    }),
  );
  if (!visible) return null;
  return (
    <div
      {...props}
      data-indeterminate={indeterminate || undefined}
      className={classes("metro-progress-indicator", className)}
    >
      <progress
        className="metro-visually-hidden"
        aria-label={text ?? label}
        max={1}
        {...(determinate ? { value: amount } : {})}
      />
      <span ref={track} className="metro-progress-indicator-track" aria-hidden="true">
        {indeterminate ? (
          <>
            <span className="metro-progress-indicator-dot" />
            <span className="metro-progress-indicator-dot" />
            <span className="metro-progress-indicator-dot" />
            <span className="metro-progress-indicator-dot" />
            <span className="metro-progress-indicator-dot" />
          </>
        ) : (
          <span ref={fill} className="metro-progress-indicator-fill" style={fillStyle} />
        )}
      </span>
      {text !== undefined && (
        <span className="metro-progress-indicator-text" aria-hidden="true">
          {text}
        </span>
      )}
    </div>
  );
}
