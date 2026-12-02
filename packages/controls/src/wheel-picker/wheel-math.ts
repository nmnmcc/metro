/**
 * Pure geometry and physics for the Metro phone wheel (`WheelPicker`).
 *
 * Positions are measured in items: position `p` puts item `p` on the selection line. A looping wheel uses an
 * unbounded "virtual" position whose item is `wrap(p, count)`; a bounded wheel keeps `p` within `[0, count - 1]`.
 * Lengths for the physics are phone logical pixels (one wheel cell is 148 of them).
 */

/** Metro phone wheel metrics and motion constants (phone logical pixels and milliseconds). */
export const wheelMetrics: {
  /** Cell pitch: a 136 px tile plus a 6 px gutter on each side. */
  readonly itemSize: 148;
  readonly itemGutter: 6;
  /** Finger travel before a touch becomes a drag. */
  readonly dragThreshold: 12;
  /** Snap to the nearest cell (and select a tapped cell): exponential ease in-out. */
  readonly snapDuration: 500;
  /** Flick speed cap, the speed at which inertia parks, and the per-second velocity retention. */
  readonly maxSpeed: 4000;
  readonly parkingSpeed: 80;
  readonly friction: 0.2;
  /** Neighbor cells fade in and out when the wheel expands or collapses. */
  readonly fadeDuration: 330;
} = {
  itemSize: 148,
  itemGutter: 6,
  dragThreshold: 12,
  snapDuration: 500,
  maxSpeed: 4000,
  parkingSpeed: 80,
  friction: 0.2,
  fadeDuration: 330,
};

/** Builds an inclusive ascending range with a finite, nonzero step, such as `numberRange(0, 55, 5)`. */
export function numberRange(from: number, to: number, step = 1): number[] {
  if (![from, to, step].every(Number.isFinite) || step === 0) return [];
  const size = Math.max(Math.abs(step), Number.EPSILON);
  const values: number[] = [];
  for (let value = from; value <= to;) {
    values.push(value);
    const next = value + size;
    if (next === value) break;
    value = next;
  }
  return values;
}

/** `index` wrapped into `[0, count)`. */
export function wrap(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

/** Keeps a position on the wheel: unchanged when looping, clamped to the first and last cell otherwise. */
export function clampPosition(position: number, count: number, loop: boolean): number {
  if (loop || count <= 0) return position;
  return Math.min(Math.max(position, 0), count - 1);
}

/** The item index on the selection line at `position`. */
export function indexAt(position: number, count: number, loop: boolean): number {
  const nearest = Math.round(clampPosition(position, count, loop));
  return loop ? wrap(nearest, count) : nearest;
}

/**
 * The position that shows `index` and lies nearest `from`. A looping wheel takes the shorter way round, so going
 * from December to January moves one cell down rather than eleven up.
 */
export function positionFor(index: number, from: number, count: number, loop: boolean): number {
  if (!loop || count <= 0) return index;
  const base = Math.round(from);
  const delta = wrap(index - base, count);
  return delta > count / 2 ? base + delta - count : base + delta;
}

/** Moves `delta` cells from `index`, wrapping on a looping wheel and stopping at the ends otherwise. */
export function stepIndex(index: number, delta: number, count: number, loop: boolean): number {
  if (count <= 0) return 0;
  return loop ? wrap(index + delta, count) : Math.min(Math.max(index + delta, 0), count - 1);
}

export interface WheelSlot {
  /** Position of the slot relative to the virtual wheel (an integer). */
  readonly position: number;
  /** Item shown in the slot. */
  readonly index: number;
  /** Signed distance from the selection line, in cells. */
  readonly distance: number;
}

/**
 * Slots to render for `position`: `radius` cells above and below the selection line. A bounded wheel leaves
 * slots beyond its ends empty, as the real wheel shows blank space past the first and last value.
 */
export function visibleSlots(position: number, count: number, radius: number, loop: boolean): WheelSlot[] {
  if (count <= 0) return [];
  const slots: WheelSlot[] = [];
  const first = Math.floor(position - radius);
  const last = Math.ceil(position + radius);
  for (let slot = first; slot <= last; slot++) {
    if (!loop && (slot < 0 || slot >= count)) continue;
    slots.push({
      position: slot,
      index: wrap(slot, count),
      distance: slot - position,
    });
  }
  return slots;
}

export interface Flick {
  /** Signed travel in the direction of the speed at release (phone logical pixels). */
  readonly distance: number;
  /** Time until the wheel parks, in ms. */
  readonly duration: number;
}

/**
 * Inertia after a flick released at `velocity` (phone logical pixels per second). Velocity decays as
 * `v(t) = v0 · friction^t` until it reaches the parking speed; the travelled distance is the integral of that.
 */
export function flick(velocity: number): Flick {
  const { maxSpeed, parkingSpeed, friction } = wheelMetrics;
  const speed = Math.min(Math.abs(velocity), maxSpeed);
  if (speed <= parkingSpeed) return { distance: 0, duration: 0 };
  const seconds = Math.log(parkingSpeed / speed) / Math.log(friction);
  const distance = (speed * (friction ** seconds - 1)) / Math.log(friction);
  return { distance: Math.sign(velocity) * distance, duration: seconds * 1000 };
}

/**
 * Fraction of a flick's distance covered after `progress` (0–1) of its `duration` (ms). This is the exact
 * position of the decaying velocity, so the wheel slows down physically rather than along a generic curve.
 */
export function flickProgress(progress: number, duration: number): number {
  if (duration <= 0) return 1;
  const seconds = duration / 1000;
  const { friction } = wheelMetrics;
  const t = Math.min(Math.max(progress, 0), 1);
  return (friction ** (seconds * t) - 1) / (friction ** seconds - 1);
}

/** Exponential ease in-out (exponent 2): the curve the wheel uses to settle on a cell. */
export function exponentialEaseInOut(progress: number, exponent = 2): number {
  const t = Math.min(Math.max(progress, 0), 1);
  const easeIn = (x: number): number => (Math.exp(exponent * x) - 1) / (Math.exp(exponent) - 1);
  return t < 0.5 ? easeIn(t * 2) / 2 : 1 - easeIn(2 - t * 2) / 2;
}

/**
 * Where a flick from `position` comes to rest: the inertial end point rounded to the nearest cell, so the
 * flick settles exactly on a value. Bounded wheels stop at their ends.
 */
export function restingPosition(position: number, travel: number, count: number, loop: boolean): number {
  return clampPosition(Math.round(position + travel), count, loop);
}

/**
 * Estimates the speed at release (units per second) from recent pointer samples, ignoring samples older than
 * `window` ms before the last one. Returns 0 when the finger rested before lifting.
 */
export function releaseVelocity(
  samples: readonly { readonly time: number; readonly value: number }[],
  releasedAt: number = samples.at(-1)?.time ?? 0,
  window = 100,
): number {
  const last = samples.at(-1);
  if (!last || releasedAt - last.time > window) return 0;
  const first = samples.find((sample) => last.time - sample.time <= window);
  if (!first || last.time - first.time < 8) return 0;
  return ((last.value - first.value) / (last.time - first.time)) * 1000;
}
