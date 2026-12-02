import { useEffect, useState, useSyncExternalStore } from "react";

import { systemScheduler } from "../scheduler/scheduler.js";
import type { TileScheduler } from "../scheduler/scheduler.js";
import type { BadgeAdapter } from "./badge-adapter.js";
import { normalizeBadge } from "./badge-content.js";
import type { BadgeContent } from "./badge-content.js";

/** Options for `createBadgeStore` and `useBadge`. */
export interface BadgeStoreOptions {
  /** Clock for expiry (default `systemScheduler`). */
  scheduler?: TileScheduler;
  /** Mirrors every change to the host, for example, `badgeAdapter()` for the Badging API. */
  adapter?: BadgeAdapter;
}

/** A tile's badge. */
export interface BadgeStore {
  readonly get: () => BadgeContent | null;
  /** Shows a badge; with `expires` (ms since the epoch) it clears itself then. */
  readonly set: (badge: BadgeContent | null, options?: { expires?: number }) => void;
  readonly clear: () => void;
  /** Stops the expiry timer; the badge stays until `resume`. */
  readonly suspend: () => void;
  /** Re-arms the expiry timer (clearing the badge if it expired meanwhile). */
  readonly resume: () => void;
  readonly subscribe: (listener: () => void) => () => void;
}

const same = (a: BadgeContent | null, b: BadgeContent | null): boolean =>
  a === b ||
  (a?.kind === "number" && b?.kind === "number" && a.value === b.value) ||
  (a?.kind === "glyph" && b?.kind === "glyph" && a.glyph === b.glyph);

/**
 * Holds a tile's badge: `set` replaces it (optionally until an expiry time, when it clears itself), `clear` removes
 * it, and an adapter can mirror it to the app icon.
 */
export function createBadgeStore(options: BadgeStoreOptions = {}): BadgeStore {
  const scheduler = options.scheduler ?? systemScheduler;
  const listeners = new Set<() => void>();
  const runtime = {
    badge: null as BadgeContent | null,
    expires: undefined as number | undefined,
    cancel: undefined as (() => void) | undefined,
    suspended: false,
  };
  const mirror = async (badge: BadgeContent | null): Promise<void> => {
    try {
      await options.adapter?.set(badge);
    } catch {
      // Mirroring to the app icon is best effort; the tile's badge is the source of truth.
    }
  };
  const commit = (badge: BadgeContent | null): void => {
    if (same(badge, runtime.badge)) return;
    runtime.badge = badge;
    void mirror(badge);
    for (const listener of listeners) listener();
  };
  const cancelExpiry = (): void => {
    runtime.cancel?.();
    runtime.cancel = undefined;
  };
  const clear = (): void => {
    runtime.expires = undefined;
    cancelExpiry();
    commit(null);
  };
  const armExpiry = (): void => {
    cancelExpiry();
    const { expires } = runtime;
    if (runtime.suspended || expires === undefined) return;
    const delay = expires - scheduler.now();
    if (delay <= 0) clear();
    else runtime.cancel = scheduler.schedule(clear, delay);
  };
  return {
    get: () => runtime.badge,
    set: (badge, setOptions = {}) => {
      const normalized = normalizeBadge(badge);
      const { expires } = setOptions;
      if (expires !== undefined) {
        if (!Number.isFinite(expires)) throw new TypeError("expires is a time in ms since the epoch");
        if (expires <= scheduler.now()) {
          clear();
          return;
        }
      }
      runtime.expires = normalized ? expires : undefined;
      commit(normalized);
      armExpiry();
    },
    clear,
    suspend() {
      runtime.suspended = true;
      cancelExpiry();
    },
    resume() {
      runtime.suspended = false;
      armExpiry();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * A badge for the component's lifetime: `[badge, store]`, re-rendering when it changes or expires. The options are
 * read once, on the first render. Expiry pauses while the component is unmounted.
 */
export function useBadge(options: BadgeStoreOptions = {}): [BadgeContent | null, BadgeStore] {
  const [store] = useState(() => createBadgeStore(options));
  useEffect(() => {
    store.resume();
    return () => store.suspend();
  }, [store]);
  const badge = useSyncExternalStore(store.subscribe, store.get, store.get);
  return [badge, store];
}
