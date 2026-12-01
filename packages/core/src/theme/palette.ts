import type { Platform, Theme } from "../types.js";
import { accentColors, isAccentName } from "./accents.js";
import type { Accent } from "./accents.js";
import { contrast, ensureContrast, parseHex, shiftLightness, toHex } from "./color.js";

/** Page background per theme and platform: desktop dark pages are #1d1d1d, phone dark pages are black. */
export function canvasColor(theme: Theme, platform: Platform): string {
  if (theme === "light") return "#ffffff";
  return platform === "phone" ? "#000000" : "#1d1d1d";
}

/** The accent custom properties `MetroProvider` sets inline. */
export interface AccentTokens {
  /** The accent as chosen. Used for fills (selected tiles, toggles, progress). */
  "--metro-accent": string;
  /** Text and icons drawn on an accent fill (≥ 4.5:1). */
  "--metro-on-accent": string;
  /** Accent used as text or a thin icon on neutral theme surfaces, adjusted to ≥ 4.5:1 (links, Pivot headers). */
  "--metro-accent-text": string;
  /** Accent fill under a hovering pointer. */
  "--metro-accent-hover": string;
  /** Accent fill while pressed. */
  "--metro-accent-pressed": string;
}

/** The hex color for an accent name, or the hex color as given. */
export function resolveAccent(accent: Accent): string {
  return isAccentName(accent) ? accentColors[accent] : accent;
}

/**
 * Set theme accent colors so labels have at least 4.5:1 contrast in every state. Accent fills keep the exact Metro
 * color. Only colors used for or with text change.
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
