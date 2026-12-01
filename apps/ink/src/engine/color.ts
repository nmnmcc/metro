export type Rgb = readonly [number, number, number];

export interface Dab {
  readonly id: string;
  readonly color: Rgb;
  readonly amount: number;
}

const floor = 0.03;

export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export function rgbToHex(rgb: Rgb): string {
  return `#${rgb
    .map((channel) =>
      Math.round(Math.min(1, Math.max(0, channel)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Pigment absorbance: mixing averages it, so blue and yellow give green as real paint does. */
export function absorbance(rgb: Rgb): Rgb {
  return [-Math.log(Math.max(rgb[0], floor)), -Math.log(Math.max(rgb[1], floor)), -Math.log(Math.max(rgb[2], floor))];
}

export function mixPaint(dabs: readonly Dab[]): Rgb | null {
  const total = dabs.reduce((sum, dab) => sum + dab.amount, 0);
  if (total <= 0) return null;
  const sum = dabs.reduce<[number, number, number]>(
    (acc, dab) => {
      const k = absorbance(dab.color);
      return [acc[0] + k[0] * dab.amount, acc[1] + k[1] * dab.amount, acc[2] + k[2] * dab.amount];
    },
    [0, 0, 0],
  );
  return [Math.exp(-sum[0] / total), Math.exp(-sum[1] / total), Math.exp(-sum[2] / total)];
}

export function sameColor(a: Rgb, b: Rgb): boolean {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1 / 255;
}

export function relativeLuminance(rgb: Rgb): number {
  const linear = rgb.map((channel) => (channel <= 0.039_28 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
}
