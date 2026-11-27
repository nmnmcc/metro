import { normalizeBadge } from "./badge-content.js";
import type { BadgeContent } from "./badge-content.js";

/** The parts of `navigator` the Badging API adds. */
export interface BadgingNavigator {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

export interface BadgeAdapter {
  /** `true` when the host exposes the Badging API (installed web apps). */
  readonly supported: boolean;
  /** Mirrors a badge on the app icon: counts as counts, glyphs as the flag dot, no badge clears. */
  set(badge: BadgeContent | null): Promise<void>;
  clear(): Promise<void>;
}

/**
 * Bridges tile badges to the Badging API (`navigator.setAppBadge` / `clearAppBadge`), the host's badge on the
 * installed app's icon. Counts set a number (the host abbreviates), glyphs — which the API cannot draw — set the
 * flag badge, and no badge clears it. Without the API every call resolves without effect.
 */
export function badgeAdapter(
  host: BadgingNavigator | undefined = typeof navigator === "undefined" ? undefined : (navigator as BadgingNavigator),
): BadgeAdapter {
  const supported = typeof host?.setAppBadge === "function" && typeof host.clearAppBadge === "function";
  const clear = async (): Promise<void> => {
    if (supported) await host?.clearAppBadge?.();
  };
  return {
    supported,
    clear,
    async set(badge) {
      const normalized = normalizeBadge(badge);
      if (!supported) return;
      if (!normalized) await clear();
      else if (normalized.kind === "number") await host?.setAppBadge?.(normalized.value);
      else await host?.setAppBadge?.();
    },
  };
}
