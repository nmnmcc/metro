/** The 20 Metro accent colors. */
export const accentColors = {
  lime: "#a4c400",
  green: "#60a917",
  emerald: "#008a00",
  teal: "#00aba9",
  cyan: "#1ba1e2",
  cobalt: "#0050ef",
  indigo: "#6a00ff",
  violet: "#aa00ff",
  pink: "#f472d0",
  magenta: "#d80073",
  crimson: "#a20025",
  red: "#e51400",
  orange: "#fa6800",
  amber: "#f0a30a",
  yellow: "#e3c800",
  brown: "#825a2c",
  olive: "#6d8764",
  steel: "#647687",
  mauve: "#76608a",
  taupe: "#87794e",
} as const;

export type AccentName = keyof typeof accentColors;

/** An accent name from `accentColors` or any `#rgb` / `#rrggbb` color. */
export type Accent = AccentName | `#${string}`;

/** Whether `value` names one of the 20 Metro accent colors. */
export function isAccentName(value: string): value is AccentName {
  return Object.hasOwn(accentColors, value);
}

/** The accent names in palette order. */
export const accentNames: readonly AccentName[] = Object.keys(accentColors).filter(isAccentName);
