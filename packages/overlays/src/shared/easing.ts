/**
 * An exponential ease-in-out curve, `f(t) = (e^(k·t) − 1) / (e^k − 1)` mirrored about the midpoint, sampled into a CSS
 * `linear()` easing so the Web Animations API reproduces it exactly. Metro uses exponent 2 for the context menu's page
 * zoom-out.
 */
export function exponentialInOut(exponent = 2, samples = 24): string {
  const easeIn = (t: number): number => (Math.exp(exponent * t) - 1) / (Math.exp(exponent) - 1);
  const value = (t: number): number => (t < 0.5 ? easeIn(t * 2) / 2 : 1 - easeIn((1 - t) * 2) / 2);
  const points = Array.from({ length: samples + 1 }, (_, index) => Number(value(index / samples).toFixed(4)));
  return `linear(${points.join(", ")})`;
}
