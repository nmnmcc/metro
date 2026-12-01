import { createContext, useContext } from "react";
import type { Context } from "react";

import type { Accent } from "../theme/accents.js";
import type { Direction, Platform, Theme } from "../types.js";

/** What the nearest `MetroProvider` resolved for its subtree. */
export interface MetroEnvironment {
  readonly dir: Direction;
  readonly theme: Theme;
  readonly platform: Platform;
  /** The accent name or hex color. Nested providers use it when they do not set their own. */
  readonly accent: Accent;
  /** Element that hosts overlays for this provider (inherits theme tokens and direction). */
  readonly portal: HTMLElement | null;
}

/** Carries the Metro environment to a subtree. `MetroProvider` and `MetroPortalScope` provide it. */
export const MetroContext: Context<MetroEnvironment | null> = createContext<MetroEnvironment | null>(null);

const fallback: MetroEnvironment = { dir: "ltr", theme: "light", platform: "desktop", accent: "cobalt", portal: null };

/** The nearest Metro environment, or light / desktop / ltr defaults outside a provider. */
export function useMetro(): MetroEnvironment {
  return useContext(MetroContext) ?? fallback;
}

/** `true` when rendered inside a `MetroProvider`. */
export function useHasMetroProvider(): boolean {
  return useContext(MetroContext) !== null;
}

/** The writing direction of the nearest provider. Directional layout, icons, and motion mirror for `rtl`. */
export function useMetroDirection(): Direction {
  return useMetro().dir;
}

/** The resolved light or dark theme of the nearest provider. */
export function useMetroTheme(): Theme {
  return useMetro().theme;
}

/** Whether the nearest provider lays out for `desktop` or `phone`. Check it when the two need different behavior. */
export function useMetroPlatform(): Platform {
  return useMetro().platform;
}
