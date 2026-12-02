/** sRGB color with channels in 0–1. */
export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** Parses a `#rgb` or `#rrggbb` color. Throws a `TypeError` for any other format. */
export function parseHex(value: string): Rgb {
  const hex = value.trim().replace(/^#/u, "");
  const full = hex.length === 3 ? hex.replaceAll(/./gu, (c) => c + c) : hex;
  if (!/^[\da-f]{6}$/iu.test(full)) throw new TypeError(`Expected a #rgb or #rrggbb color, received "${value}".`);
  const n = Number.parseInt(full, 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

const channel = (v: number): string =>
  Math.round(Math.min(1, Math.max(0, v)) * 255)
    .toString(16)
    .padStart(2, "0");

/** Formats a color as `#rrggbb`, clamping each channel to sRGB. */
export function toHex({ r, g, b }: Rgb): string {
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

const linear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/**
 * Relative luminance puts a color’s light level on a 0 to 1 scale, after converting sRGB channels to linear light
 * and weighting them.
 */
export function luminance({ r, g, b }: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Contrast from 1 to 21. Divide the lighter luminance by the darker one after adding 0.05 to each. */
export function contrast(a: Rgb, b: Rgb): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

interface Oklch {
  l: number;
  c: number;
  h: number;
}

function toOklch({ r, g, b }: Rgb): Oklch {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: Math.atan2(B, A) };
}

function fromOklch({ l: L, c, h }: Oklch): Rgb {
  const A = c * Math.cos(h);
  const B = c * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

const inGamut = ({ r, g, b }: Rgb): boolean => [r, g, b].every((v) => v >= -1e-4 && v <= 1 + 1e-4);

/**
 * Moves `color` along OKLCH lightness, keeping its hue, until it reaches `ratio` against `background`.
 * Chroma is reduced only as far as needed to stay inside sRGB. Returns the input when it already passes,
 * or the highest-contrast endpoint if the requested ratio is unattainable.
 */
export function ensureContrast(color: Rgb, background: Rgb, ratio: number): Rgb {
  if (contrast(color, background) >= ratio) return color;
  const base = toOklch(color);
  const white = { r: 1, g: 1, b: 1 };
  const black = { r: 0, g: 0, b: 0 };
  const lighten = contrast(white, background) > contrast(black, background);
  for (let step = 1; step <= 200; step++) {
    const l = lighten ? base.l + (1 - base.l) * (step / 200) : base.l * (1 - step / 200);
    let candidate = fromOklch({ ...base, l });
    for (let c = base.c; !inGamut(candidate) && c > 0; c -= 0.005) candidate = fromOklch({ l, c, h: base.h });
    // Test the 8-bit color that will actually be used, so rounding cannot drop below the ratio.
    const quantized = parseHex(toHex(candidate));
    if (contrast(quantized, background) >= ratio) return quantized;
  }
  return lighten ? white : black;
}

/** Shifts OKLCH lightness by `delta` (−1…1), clamped to sRGB. */
export function shiftLightness(color: Rgb, delta: number): Rgb {
  const o = toOklch(color);
  const out = fromOklch({ ...o, l: Math.min(1, Math.max(0, o.l + delta)) });
  return { r: Math.min(1, Math.max(0, out.r)), g: Math.min(1, Math.max(0, out.g)), b: Math.min(1, Math.max(0, out.b)) };
}
