/**
 * Turns mouse-wheel and precision-touchpad deltas into single item steps. One wheel notch (or one touchpad
 * swipe) moves one item; the stream of events a touchpad keeps sending while its inertia runs is ignored until
 * the wheel rests for `quiet` ms.
 */
export interface WheelStepper {
  /** Adds a delta (px, positive = forward) at `time` (ms). Returns the step to take: −1, 0 or 1. */
  push: (delta: number, time: number) => -1 | 0 | 1;
}

export function createWheelStepper({
  threshold = 40,
  quiet = 200,
}: { threshold?: number; quiet?: number } = {}): WheelStepper {
  let total = 0;
  let last = Number.NEGATIVE_INFINITY;
  let locked = false;
  return {
    push: (delta, time) => {
      const resting = time - last > quiet;
      last = time;
      if (resting) {
        locked = false;
        total = 0;
      }
      if (locked) return 0;
      total += delta;
      if (Math.abs(total) < threshold) return 0;
      const step = total > 0 ? 1 : -1;
      total = 0;
      locked = true;
      return step;
    },
  };
}

/** Wheel delta in px for any `deltaMode` (pixels, lines, pages). */
export function wheelPixels(delta: number, mode: number, page: number): number {
  if (mode === 1) return delta * 16;
  if (mode === 2) return delta * page;
  return delta;
}
