import { accentColors, isAccentName } from "./accents.js";
import type { Accent } from "./accents.js";
import { contrast, ensureContrast, parseHex, shiftLightness, toHex } from "./color.js";
import type { Platform, Theme } from "../types.js";

/** Page background per theme and platform: desktop dark pages are #1d1d1d, phone dark pages are black. */
export function canvasColor(theme: Theme, platform: Platform): string {
  if (theme === "light") return "#ffffff";
  return platform === "phone" ? "#000000" : "#1d1d1d";
}

export interface AccentTokens {
  /** The accent as chosen. Used for fills (selected tiles, toggles, progress). */
  "--metro-accent": string;
  /** Text and glyphs drawn on an accent fill (≥ 4.5:1). */
  "--metro-on-accent": string;
  /** Accent used as text or a thin glyph on neutral theme surfaces, adjusted to ≥ 4.5:1 (links, Pivot headers). */
  "--metro-accent-text": string;
  "--metro-accent-hover": string;
  "--metro-accent-pressed": string;
}

export function resolveAccent(accent: Accent): string {
  return isAccentName(accent) ? accentColors[accent] : accent;
}

/**
 * Derives the accent tokens for a theme so labels keep a 4.5:1 contrast ratio in every state (METRO.md §3.2).
 * The fill keeps the exact Metro accent; only text-bearing variants are adjusted.
 */
export function accentTokens(accent: Accent, theme: Theme, platform: Platform): AccentTokens {
  const fill = parseHex(resolveAccent(accent));
  // The lightest dark surface and darkest light surface bound accent contrast across the palette.
  const background = parseHex(theme === "light" ? "#d4d4d4" : platform === "phone" ? "#3e3e3e" : "#454545");
  const white = parseHex("#ffffff");
  const black = parseHex("#000000");
  const on = contrast(white, fill) >= contrast(black, fill) ? white : black;
  const pressedFill = shiftLightness(fill, on === white ? -0.08 : 0.08);
  return {
    "--metro-accent": toHex(fill),
    "--metro-on-accent": toHex(on),
    "--metro-accent-text": toHex(ensureContrast(fill, background, 4.5)),
    "--metro-accent-hover": toHex(shiftLightness(fill, on === white ? -0.04 : 0.04)),
    "--metro-accent-pressed": toHex(pressedFill),
  };
}
