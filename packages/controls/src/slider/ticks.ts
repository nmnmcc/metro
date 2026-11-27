/**
 * Tick values from `min` to `max` every `interval`, both ends included. `minFraction` is the smallest gap allowed
 * between marks as a fraction of the track; marks that would sit closer are dropped by thinning to every n-th one.
 */
export function tickValues(min: number, max: number, interval: number, minFraction = 0): number[] {
  if (!(interval > 0) || !(max > min)) return [];
  const span = max - min;
  const stride = minFraction > 0 ? Math.max(1, Math.ceil((minFraction * span) / interval - 1e-9)) : 1;
  const spacing = interval * stride;
  const count = Math.min(Math.floor(span / spacing + 1e-9), 1000);
  const values = Array.from({ length: count + 1 }, (_, index) => Number((min + index * spacing).toPrecision(12)));
  const last = values.at(-1);
  if (last !== undefined && last !== max) {
    // Keep the end mark; drop the one before it if the two would crowd each other.
    if ((max - last) / span < minFraction) values.pop();
    values.push(max);
  }
  return values;
}
