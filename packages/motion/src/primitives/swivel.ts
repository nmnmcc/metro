import { startMotion } from "./run.js";
import type { MotionOptions, MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

export interface SwivelOptions extends MotionOptions {
  /** `x`: turn about the horizontal center line (dialogs, menus). `y`: about the vertical center line. */
  axis?: "x" | "y";
}

export function startSwivelMotion(element: Element, open: boolean, { axis = "x", ...options }: SwivelOptions = {}): MotionPlayback {
  const rotate = axis === "x" ? "rotateX" : "rotateY";
  const transform = (degrees: number): string => `perspective(1000px) ${rotate}(${degrees}deg)`;
  const front = { transform: transform(0), opacity: 1 };
  const edge = transform(open ? -90 : 90);
  const hidden = { transform: edge, opacity: 0 };
  const turn = { transform: edge, opacity: 1, offset: open ? 0.01 : 0.99 };
  return startMotion(element, open ? [hidden, turn, front] : [front, turn, hidden], open
    ? { duration: durations.standard, easing: curves.exponentialOut, fill: "backwards" }
    : { duration: durations.quick + 50, easing: curves.accelerate, fill: "forwards" },
  options);
}

/** Swivel in: a dialog or context menu turns into view about its center line. */
export async function swivelIn(element: Element, options?: SwivelOptions): Promise<void> {
  await startSwivelMotion(element, true, options).finished;
}

/** Swivel out: the surface turns away about the same line. */
export async function swivelOut(element: Element, options?: SwivelOptions): Promise<void> {
  await startSwivelMotion(element, false, options).finished;
}
