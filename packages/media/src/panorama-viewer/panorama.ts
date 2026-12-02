/** How the picture closes into a 360° ring. */
export type PanoramaSeam = "mirror" | "wrap";

const friction = 0.94;
const restingSpeed = 0.2;
const frameDuration = 16;

/** `value` wrapped into `[0, period)`. */
export function wrap(value: number, period: number): number {
  if (period <= 0 || !Number.isFinite(value)) return 0;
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

interface Glide {
  distance: number;
  duration: number;
  ease: (progress: number) => number;
}

/** Project a release in px/ms using a fixed decay rate across display refresh rates. */
export function glideOf(velocity: number): Glide | null {
  const speed = velocity * frameDuration;
  if (Math.abs(speed) <= restingSpeed) return null;
  const cutoff = restingSpeed / Math.abs(speed);
  return {
    distance: (speed * friction * (1 - cutoff)) / (1 - friction),
    duration: (Math.log(cutoff) / Math.log(friction)) * frameDuration,
    ease: (progress) => (1 - cutoff ** progress) / (1 - cutoff),
  };
}
