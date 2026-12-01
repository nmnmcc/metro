/** How the picture closes into a 360° ring. */
export type PanoramaSeam = "mirror" | "wrap";

/** Share of the speed kept each frame while a flick glides to a stop. */
export const friction = 0.94;
/** Speed, in CSS px per frame, below which a glide stops. */
export const restingSpeed = 0.2;
/** A finger that rests this long, in ms, before lifting releases without momentum. */
export const restBeforeRelease = 80;

/** `value` wrapped into `[0, period)`. */
export function wrap(value: number, period: number): number {
  if (period <= 0) return 0;
  return ((value % period) + period) % period;
}

/**
 * Width of one full turn in CSS px. `wrap` pictures already cover 360°, so one copy is a turn. `mirror` pictures
 * join the photo and its mirror image, so a turn is two copies.
 */
export function periodOf(seam: PanoramaSeam, aspect: number, height: number): number {
  return (seam === "mirror" ? 2 : 1) * aspect * height;
}

/** The whole-degree heading, 0 to 359, for an offset along a turn. */
export function headingOf(offset: number, period: number): number {
  if (period <= 0) return 0;
  return Math.round((wrap(offset, period) / period) * 360) % 360;
}

/** The offset along a turn for a heading in degrees. */
export function offsetOf(heading: number, period: number): number {
  return (wrap(heading, 360) / 360) * period;
}

/**
 * How many turns the strip repeats. The strip starts one turn before the view and must still cover the view at
 * the end of a turn.
 */
export function turnsFor(width: number, period: number): number {
  if (period <= 0) return 1;
  return 2 + Math.ceil(width / period);
}

/** Speed, in CSS px per 16 ms frame, of a drag that moved `delta` px in `elapsed` ms. */
export function frameSpeed(delta: number, elapsed: number): number {
  return (delta / Math.max(1, elapsed)) * 16;
}

/** The distance a glide that starts at `speed` covers before it stops. */
export function glideDistance(speed: number): number {
  let distance = 0;
  let current = speed;
  while (Math.abs(current) > restingSpeed) {
    current *= friction;
    distance += current;
  }
  return distance;
}
