/**
 * Recognizes a semantic pinch from two contacts: the distance between the fingers has to change in the same
 * direction on `count` consecutive moves, and by at least `slop` px overall, before the control switches views.
 * Pinching closer zooms out; spreading zooms in.
 */
export interface PinchTracker {
  /** Feeds the current contact distance; returns the recognized direction once, then `null` until it changes. */
  update: (distance: number) => "in" | "out" | null;
  reset: () => void;
}

export function createPinchTracker({ count = 2, slop = 10 }: { count?: number; slop?: number } = {}): PinchTracker {
  let start = -1;
  let previous = -1;
  let direction: "in" | "out" | null = null;
  let streak = 0;
  const reset = (): void => {
    start = -1;
    previous = -1;
    direction = null;
    streak = 0;
  };
  return {
    update: (distance) => {
      if (start < 0) {
        start = distance;
        previous = distance;
        return null;
      }
      if (distance === previous) return null;
      const next = distance < previous ? "out" : "in";
      if (next === direction) streak++;
      else {
        direction = next;
        streak = 1;
      }
      previous = distance;
      if (streak < count || Math.abs(distance - start) < slop) return null;
      start = distance;
      streak = 0;
      direction = null;
      return next;
    },
    reset,
  };
}

/** Distance between two points. */
export function contactDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
