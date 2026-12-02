import { inlineSign, startMotion } from "./run.js";
import type { MotionOptions, MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

export interface SwivelOptions extends MotionOptions {
  /** `x`: turn about the horizontal center line (dialogs, menus). `y`: about the vertical center line. */
  axis?: "x" | "y";
}

/**
 * Starts a swivel in (350 ms, exponential ease-out) or out (250 ms, exponential ease-in), the same timing as the
 * turnstile. Reduced motion applies the end state at once.
 */
export function startSwivelMotion(
  element: Element,
  open: boolean,
  { axis = "x", ...options }: SwivelOptions = {},
): MotionPlayback {
  const rotate = axis === "x" ? "rotateX" : "rotateY";
  const sign = axis === "x" ? 1 : inlineSign(element);
  const transform = (degrees: number): string => `perspective(1000px) ${rotate}(${degrees * sign}deg)`;
  const front = { transform: transform(0), opacity: 1 };
  const edge = transform(open ? -90 : 90);
  const hidden = { transform: edge, opacity: 0 };
  const turn = { transform: edge, opacity: 1, offset: open ? 0.01 : 0.99 };
  return startMotion(
    element,
    open ? [hidden, turn, front] : [front, turn, hidden],
    open
      ? { duration: durations.turnstileIn, easing: curves.exponentialOut, fill: "backwards" }
      : { duration: durations.turnstileOut, easing: curves.exponentialIn, fill: "forwards" },
    options,
  );
}

/** Swivel in: a dialog or context menu turns into view about its center line. */
export async function swivelIn(element: Element, options?: SwivelOptions): Promise<void> {
  await startSwivelMotion(element, true, options).finished;
}

/** Swivel out: the surface turns away about the same line. */
export async function swivelOut(element: Element, options?: SwivelOptions): Promise<void> {
  await startSwivelMotion(element, false, options).finished;
}
