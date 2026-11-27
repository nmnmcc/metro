import type { CSSProperties } from "react";

export type Direction = "ltr" | "rtl";

/** Metro themes. `system` follows `prefers-color-scheme`. */
export type ThemePreference = "light" | "dark" | "system";
export type Theme = "light" | "dark";

/**
 * The Metro platform a surface follows.
 * - `desktop`: wide canvas for pointer, keyboard and touch (120 px grid, edge bars, charms).
 * - `phone`: narrow touch-first canvas (phone type ramp, pivots and panoramas, bottom app bar).
 */
export type Platform = "desktop" | "phone";
export type PlatformPreference = Platform | "auto";

/** Inline style that also accepts CSS custom properties. */
export type MetroStyle = CSSProperties & { [key: `--${string}`]: string | number | undefined };
