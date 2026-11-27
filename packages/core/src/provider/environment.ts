import { createContext, useContext } from "react";
import type { Context } from "react";
import type { Direction, Platform, Theme } from "../types.js";

export interface MetroEnvironment {
  readonly dir: Direction;
  readonly theme: Theme;
  readonly platform: Platform;
  /** Element that hosts overlays for this provider (inherits theme tokens and direction). */
  readonly portal: HTMLElement | null;
}

export const MetroContext: Context<MetroEnvironment | null> = createContext<MetroEnvironment | null>(null);

const fallback: MetroEnvironment = { dir: "ltr", theme: "light", platform: "desktop", portal: null };

/** The nearest Metro environment, or light / desktop / ltr defaults outside a provider. */
export function useMetro(): MetroEnvironment {
  return useContext(MetroContext) ?? fallback;
}

/** `true` when rendered inside a `MetroProvider`. */
export function useHasMetroProvider(): boolean {
  return useContext(MetroContext) !== null;
}

export function useMetroDirection(): Direction {
  return useMetro().dir;
}

export function useMetroTheme(): Theme {
  return useMetro().theme;
}

export function useMetroPlatform(): Platform {
  return useMetro().platform;
}
