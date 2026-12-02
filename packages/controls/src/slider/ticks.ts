/**
 * Tick values from `min` to `max` every `interval`, both ends included. `minFraction` is the smallest gap allowed
 * between marks as a fraction of the track; marks that would sit closer are dropped by thinning to every n-th one.
 */
export function tickValues(min: number, max: number, interval: number, minFraction = 0): number[] {
  const span = max - min;
  if (!(interval > 0) || !Number.isFinite(interval) || !(span > 0) || !Number.isFinite(span)) return [];
  const stride = Math.max(1, Math.ceil(span / interval / 1000), Math.ceil((minFraction * span) / interval - 1e-9));
  const spacing = interval * stride;
  const count = Math.min(Math.floor(span / spacing + 1e-9), 1000);
  const values = [min];
  let last = min;
  for (let index = 1; index <= count; index += 1) {
    const value = min + index * spacing;
    const rounded = Number(value.toPrecision(15));
    // Remove floating-point drift only when rounding preserves the distance between ticks.
    const tick = Math.abs(rounded - value) <= spacing * 1e-9 ? rounded : value;
    if (tick > last && tick < max) {
      values.push(tick);
      last = tick;
    }
  }
  if ((max - last) / span < minFraction) values.pop();
  values.push(max);
  return values;
}
