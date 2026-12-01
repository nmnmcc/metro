import { normalizeBadge } from "./badge-content.js";
import type { BadgeContent } from "./badge-content.js";

/** The parts of `navigator` the Badging API adds. */
export interface BadgingNavigator {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

/** Mirrors a tile's badge to the installed app's icon. */
export interface BadgeAdapter {
  /** `true` when the host exposes the Badging API (installed web apps). */
  readonly supported: boolean;
  /** Mirrors a badge on the app icon: counts as counts, icons as the flag dot, no badge clears. */
  set(badge: BadgeContent | null): Promise<void>;
  /** Removes the badge from the app icon. */
  clear(): Promise<void>;
}

/**
 * Bridges tile badges to the Badging API (`navigator.setAppBadge` / `clearAppBadge`), the host's badge on the
 * installed app's icon. Counts set a number (the host abbreviates), icons — which the API cannot draw — set the
 * flag badge, and no badge clears it. Without the API every call resolves without effect.
 */
export function badgeAdapter(
  host: BadgingNavigator | undefined = typeof navigator === "undefined" ? undefined : navigator,
): BadgeAdapter {
  const setAppBadge = host?.setAppBadge?.bind(host);
  const clearAppBadge = host?.clearAppBadge?.bind(host);
  const supported = setAppBadge !== undefined && clearAppBadge !== undefined;
  const clear = async (): Promise<void> => {
    if (supported) await clearAppBadge();
  };
  return {
    supported,
    clear,
    async set(badge) {
      const normalized = normalizeBadge(badge);
      if (!supported) return;
      if (!normalized) await clearAppBadge();
      else if (normalized.kind === "number") await setAppBadge(normalized.value);
      else await setAppBadge();
    },
  };
}
