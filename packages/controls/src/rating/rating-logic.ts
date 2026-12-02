/** Rounds and clamps a rating to an integer between `min` and `max`. */
export function clampRating(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * The rating under a pointer at `x` over a row of `max` equal stars: the star under the pointer, or 0 (clear)
 * before the first star. `min` is 1 when clearing is disabled.
 */
export function ratingFromPoint(
  x: number,
  left: number,
  width: number,
  max: number,
  rtl: boolean,
  min: number,
): number {
  if (width <= 0) return min;
  const offset = rtl ? left + width - x : x - left;
  const rating = offset < 0 ? 0 : Math.max(1, Math.ceil((offset / width) * max));
  return Math.min(max, Math.max(min, rating));
}

/** How much of star `index` (0-based) is filled: 0, 1, or a fraction for the average rating. */
export function starFill(
  index: number,
  mode: "tentative" | "user" | "average" | "empty",
  rating: number,
  average: number,
): number {
  if (mode === "empty") return 0;
  const value = mode === "average" ? average : rating;
  return Math.min(1, Math.max(0, value - index));
}
