import { ensureContrast, parseHex, toHex, useMetroDirection } from "@nmnmcc/metro";
import { useId } from "react";
import type { ReactElement } from "react";

/** Start backgrounds: a solid colour with an original pattern drawn in the accent colour on a 1600 × 900 tile. */
export interface Pattern {
  readonly id: string;
  readonly name: string;
  readonly draw: (accent: string) => ReactElement[];
}

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index);

export const patterns: readonly Pattern[] = [
  { id: "plain", name: "Plain", draw: () => [] },
  {
    id: "ribbons",
    name: "Ribbons",
    draw: (accent) =>
      range(5).map((index) => (
        <path
          key={index}
          fill="none"
          stroke={accent}
          strokeOpacity={0.55 - index * 0.08}
          strokeWidth={46 - index * 7}
          d={`M-40 ${640 + index * 40}C300 ${480 - index * 30} 620 ${880 - index * 20} 980 ${640 + index * 18}S1460 ${420 + index * 35} 1660 ${560 + index * 30}`}
        />
      )),
  },
  {
    id: "petals",
    name: "Petals",
    draw: (accent) =>
      range(26).map((index) => (
        <path
          key={index}
          fill={accent}
          fillOpacity={0.25 + ((index * 3) % 4) * 0.12}
          transform={`translate(${(index * 263) % 1600} ${120 + ((index * 151) % 720)}) rotate(${(index * 47) % 360}) scale(${0.6 + ((index * 7) % 5) * 0.2})`}
          d="M0 0C30-40 80-40 90 0C80 40 30 40 0 0Z"
        />
      )),
  },
  {
    id: "circuit",
    name: "Circuit",
    draw: (accent) =>
      range(18).map((index) => {
        const y = 80 + index * 46;
        const turn = 200 + ((index * 337) % 1100);
        return (
          <g key={index} fill={accent} stroke={accent}>
            <path fill="none" strokeOpacity={0.55} strokeWidth={3} d={`M0 ${y}H${turn}l40 40H1600`} />
            <circle stroke="none" cx={turn + 40} cy={y + 40} r={7} />
          </g>
        );
      }),
  },
  {
    id: "facets",
    name: "Facets",
    draw: (accent) =>
      range(80).map((index) => {
        const column = index % 16;
        const row = Math.floor(index / 16);
        return (
          <path
            key={index}
            fill={accent}
            fillOpacity={(((column * 5 + row * 3) % 7) / 7) * 0.6}
            d={`M${column * 100} ${450 + row * 100}l100 0l-50 100z`}
          />
        );
      }),
  },
  {
    id: "waves",
    name: "Waves",
    draw: (accent) =>
      range(7).map((index) => {
        const y = 560 + index * 50;
        return (
          <path
            key={index}
            fill={accent}
            fillOpacity={0.12 + index * 0.06}
            d={`M0 ${y}Q200 ${y - 60} 400 ${y}T800 ${y}T1200 ${y}T1600 ${y}V900H0Z`}
          />
        );
      }),
  },
  {
    id: "dots",
    name: "Dots",
    draw: (accent) =>
      range(32 * 18).flatMap((index) => {
        const column = index % 32;
        const row = Math.floor(index / 32);
        const radius = ((column + row * 0.6) / 40) * 14 - 2;
        return radius > 0.5
          ? [<circle key={index} fill={accent} cx={column * 50 + 25} cy={row * 50 + 25} r={radius} />]
          : [];
      }),
  },
];

/** The pattern, repeated `repeat` times along the inline axis, filling its box from the bottom start corner. */
export function PatternArt({
  id,
  accent,
  repeat = 1,
  className,
}: {
  id: string;
  accent: string;
  repeat?: number;
  className?: string;
}): ReactElement {
  const tile = useId();
  const direction = useMetroDirection();
  const pattern = patterns.find((entry) => entry.id === id) ?? patterns[0];
  return (
    <svg
      className={className}
      viewBox={`0 0 ${1600 * repeat} 900`}
      preserveAspectRatio={direction === "rtl" ? "xMaxYMax slice" : "xMinYMax slice"}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id={tile} width="1600" height="900" patternUnits="userSpaceOnUse">
          {pattern?.draw(accent)}
        </pattern>
      </defs>
      <rect width={1600 * repeat} height="900" fill={`url(#${CSS.escape(tile)})`} />
    </svg>
  );
}

/** Background colours offered in Personalize. */
export const backgrounds = [
  { value: "#1d1d6b", label: "Indigo" },
  { value: "#18184a", label: "Midnight blue" },
  { value: "#2b0a3d", label: "Dark purple" },
  { value: "#4a0f2f", label: "Plum" },
  { value: "#5a1414", label: "Dark red" },
  { value: "#5c2a00", label: "Brown" },
  { value: "#2f3b06", label: "Olive" },
  { value: "#0b3d2e", label: "Forest green" },
  { value: "#003b4f", label: "Dark teal" },
  { value: "#00305e", label: "Navy" },
  { value: "#1f1f1f", label: "Charcoal" },
  { value: "#3a3a3a", label: "Dark gray" },
] as const;

/** Accent colours offered in Personalize: the pattern, selection and focus colour. */
export const accents = [
  { value: "#5b5bd6", label: "Blue violet" },
  { value: "#2e8bd8", label: "Sky blue" },
  { value: "#00a8a8", label: "Teal" },
  { value: "#2fae4e", label: "Green" },
  { value: "#8cbf26", label: "Lime" },
  { value: "#f0a30a", label: "Gold" },
  { value: "#e3732c", label: "Orange" },
  { value: "#d8434e", label: "Red" },
  { value: "#d6449f", label: "Pink" },
  { value: "#9c4fd6", label: "Purple" },
  { value: "#7a7a7a", label: "Gray" },
  { value: "#c9c9c9", label: "Silver" },
] as const;
/** Keep a solid part of the pattern dark enough for Start's white text. */
export function readablePatternAccent(accent: string): string {
  try {
    return toHex(ensureContrast(parseHex(accent), parseHex("#fff"), 4.5));
  } catch {
    return "#5b5bd6";
  }
}
