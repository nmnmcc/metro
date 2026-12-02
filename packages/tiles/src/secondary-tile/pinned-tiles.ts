import { useSyncExternalStore } from "react";

import type { TileSize } from "../content/tile-content.js";
import { isOneOf, isRecord } from "../shared/guards.js";

/**
 * A secondary tile opens a place in the app, like a city, playlist, or contact. The user pins it to Start. Its
 * `arguments` tell the app which place to open.
 */
export interface PinnedTile {
  /** Unique within the app: 1–64 letters, digits, `.`, `_` or `-`, starting with a letter or digit. */
  readonly id: string;
  /** Name on the tile (the user may edit it when pinning). */
  readonly name: string;
  /** Deep-link arguments passed back when the tile is activated (at most 2048 characters). */
  readonly arguments: string;
  /** Logo per size (the default face). */
  readonly logo?: Partial<Record<TileSize, string>>;
  /** Small logo for branding. */
  readonly brandLogo?: string;
  /** Size the user picked. Default `medium`. */
  readonly size?: TileSize;
  /** Show the name on the tile. Default `true`. */
  readonly showName?: boolean;
  /** Tile color `#rrggbb`; the accent otherwise. */
  readonly background?: string;
  /** When it was pinned (ms since the epoch). */
  readonly pinnedAt: number;
}

/** What an app supplies to pin a tile. */
export type PinnedTileInput = Omit<PinnedTile, "pinnedAt">;

const idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u;
const sizes: readonly TileSize[] = ["small", "medium", "wide", "large"];

function readLogo(value: unknown): Partial<Record<TileSize, string>> {
  if (!isRecord(value)) throw new TypeError("logo: an image source per size");
  const logo: Partial<Record<TileSize, string>> = {};
  for (const [size, src] of Object.entries(value)) {
    if (!isOneOf(sizes, size) || typeof src !== "string") throw new TypeError("logo: an image source per size");
    logo[size] = src;
  }
  return logo;
}

/** Validates a pinned tile from any source; throws a TypeError naming the field. */
export function validatePinnedTile(value: unknown, now: number = Date.now()): PinnedTile {
  if (!isRecord(value)) throw new TypeError("A pinned tile is an object");
  const { id, name, arguments: launchArguments, logo, brandLogo, size, showName, background, pinnedAt } = value;
  if (typeof id !== "string" || !idPattern.test(id)) {
    throw new TypeError("id: 1–64 letters, digits, '.', '_' or '-', starting with a letter or digit");
  }
  if (typeof name !== "string" || name.trim() === "" || name.length > 256)
    throw new TypeError("name: 1–256 characters");
  if (typeof launchArguments !== "string" || launchArguments.length > 2048)
    throw new TypeError("arguments: text of at most 2048 characters");
  if (brandLogo !== undefined && typeof brandLogo !== "string") throw new TypeError("brandLogo: an image source");
  if (size !== undefined && !isOneOf(sizes, size)) throw new TypeError("size: small, medium, wide or large");
  if (showName !== undefined && typeof showName !== "boolean") throw new TypeError("showName: true or false");
  if (background !== undefined && (typeof background !== "string" || !/^#[0-9a-f]{6}$/iu.test(background))) {
    throw new TypeError("background: #rrggbb");
  }
  return {
    id,
    name,
    arguments: launchArguments,
    ...(logo === undefined ? {} : { logo: readLogo(logo) }),
    ...(brandLogo === undefined ? {} : { brandLogo }),
    ...(size === undefined ? {} : { size }),
    ...(showName === undefined ? {} : { showName }),
    ...(background === undefined ? {} : { background }),
    pinnedAt: typeof pinnedAt === "number" && Number.isFinite(pinnedAt) ? pinnedAt : now,
  };
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The app's pinned tiles. */
export interface PinnedTileStore {
  /** Pinned tiles, oldest first. */
  readonly list: () => readonly PinnedTile[];
  readonly get: (id: string) => PinnedTile | undefined;
  readonly has: (id: string) => boolean;
  /** Adds or replaces a tile; returns it as stored. */
  readonly pin: (tile: PinnedTileInput) => PinnedTile;
  /** Removes a tile; returns whether it was pinned. */
  readonly unpin: (id: string) => boolean;
  readonly subscribe: (listener: () => void) => () => void;
}

const browserStorage = (): StorageLike | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

const storageListeners = new WeakMap<StorageLike, Set<(key: string) => void>>();

/**
 * A persistent list of pinned tiles, validated on load, synchronized across tabs through `storage` events and
 * observable with `useSyncExternalStore`. `storage: null` keeps the tiles in memory.
 */
export function createPinnedTileStore(
  options: {
    /** Where tiles are saved (default `localStorage`); `null` keeps them in memory. */
    storage?: StorageLike | null;
    /** Storage key (default `metro-pinned-tiles`). */
    key?: string;
    /** Clock for `pinnedAt`. */
    now?: () => number;
    /** Reports invalid saved tiles and storage failures. */
    onError?: (error: unknown) => void;
  } = {},
): PinnedTileStore {
  const storage = options.storage === null ? undefined : (options.storage ?? browserStorage());
  const key = options.key ?? "metro-pinned-tiles";
  const now = options.now ?? Date.now;
  const listeners = new Set<() => void>();
  const runtime: { tiles: readonly PinnedTile[]; raw?: string | null } = { tiles: [] };

  const load = (raw: string): readonly PinnedTile[] => {
    try {
      const data: unknown = JSON.parse(raw);
      const tiles = isRecord(data) && data["version"] === 1 ? data["tiles"] : undefined;
      if (!Array.isArray(tiles)) throw new TypeError("Unsupported pinned tile storage format");
      const seen = new Set<string>();
      return tiles
        .flatMap((entry: unknown) => {
          try {
            const tile = validatePinnedTile(entry, now());
            if (seen.has(tile.id)) return [];
            seen.add(tile.id);
            return [tile];
          } catch (error) {
            options.onError?.(error);
            return [];
          }
        })
        .toSorted((first, second) => first.pinnedAt - second.pinnedAt);
    } catch (error) {
      options.onError?.(error);
      return [];
    }
  };
  const list = (): readonly PinnedTile[] => {
    try {
      const raw = storage?.getItem(key);
      if (raw !== undefined && raw !== runtime.raw) {
        runtime.raw = raw;
        runtime.tiles = raw ? load(raw) : [];
      }
    } catch (error) {
      options.onError?.(error);
    }
    return runtime.tiles;
  };
  const notify = (): void => {
    for (const listener of listeners) listener();
  };
  const syncWrite = (changedKey: string): void => {
    if (changedKey === key) notify();
  };
  const syncStorage = (event: StorageEvent): void => {
    if (event.storageArea === storage && (event.key === key || event.key === null)) notify();
  };
  const write = (tiles: readonly PinnedTile[]): void => {
    runtime.tiles = tiles;
    if (!storage) {
      notify();
      return;
    }
    try {
      const raw = JSON.stringify({ version: 1, tiles });
      storage.setItem(key, raw);
      runtime.raw = raw;
    } catch (error) {
      options.onError?.(error);
      notify();
      return;
    }
    for (const sync of storageListeners.get(storage) ?? []) sync(key);
  };
  const get = (id: string): PinnedTile | undefined => list().find((tile) => tile.id === id);

  return {
    list,
    get,
    has: (id) => get(id) !== undefined,
    pin: (input) => {
      const tiles = list();
      const index = tiles.findIndex((entry) => entry.id === input.id);
      const tile = validatePinnedTile({ ...input, pinnedAt: tiles[index]?.pinnedAt ?? now() });
      write(
        index === -1
          ? [...tiles, tile].toSorted((first, second) => first.pinnedAt - second.pinnedAt)
          : tiles.with(index, tile),
      );
      return tile;
    },
    unpin: (id) => {
      const tiles = list();
      if (!tiles.some((tile) => tile.id === id)) return false;
      write(tiles.filter((tile) => tile.id !== id));
      return true;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      if (storage && listeners.size === 1) {
        const sharedListeners = storageListeners.get(storage) ?? new Set();
        sharedListeners.add(syncWrite);
        storageListeners.set(storage, sharedListeners);
        if (typeof window !== "undefined") window.addEventListener("storage", syncStorage);
      }
      return () => {
        listeners.delete(listener);
        if (storage && listeners.size === 0) {
          storageListeners.get(storage)?.delete(syncWrite);
          if (typeof window !== "undefined") window.removeEventListener("storage", syncStorage);
        }
      };
    },
  };
}

/** The app's pinned tiles, stored in `localStorage`. */
export const pinnedTiles: PinnedTileStore = createPinnedTileStore();

/** Pins (or updates) a tile without asking; use `PinTileFlyout` to let the user confirm, name and size it. */
export function pinTile(tile: PinnedTileInput, store: PinnedTileStore = pinnedTiles): PinnedTile {
  return store.pin(tile);
}

/** Unpins a tile; returns whether it was pinned. */
export function unpinTile(id: string, store: PinnedTileStore = pinnedTiles): boolean {
  return store.unpin(id);
}

/** Whether a tile is pinned. */
export function isTilePinned(id: string, store: PinnedTileStore = pinnedTiles): boolean {
  return store.has(id);
}

const emptyTiles: readonly PinnedTile[] = [];
const noTiles: () => readonly PinnedTile[] = () => emptyTiles;

/** The pinned tiles, re-rendering when they change (in this tab or another). */
export function usePinnedTiles(store: PinnedTileStore = pinnedTiles): readonly PinnedTile[] {
  return useSyncExternalStore(store.subscribe, store.list, noTiles);
}

const tileParam = "metro-tile";
const argumentsParam = "metro-arguments";

/** The URL that opens the app at a pinned tile's place: `base` with the tile id and arguments in the query. */
export function tileLaunchUrl(
  tile: Pick<PinnedTile, "id" | "arguments">,
  base: string | URL = typeof location === "undefined" ? "http://localhost/" : location.href,
): string {
  const url = new URL(base);
  url.searchParams.set(tileParam, tile.id);
  url.searchParams.set(argumentsParam, tile.arguments);
  return url.href;
}

/** Reads the tile id and arguments a launch URL carries, or `null` for a normal launch. */
export function readTileLaunch(url: string | URL): { readonly id: string; readonly arguments: string } | null {
  const parsed = new URL(url, "http://localhost/");
  const id = parsed.searchParams.get(tileParam);
  if (!id || !idPattern.test(id)) return null;
  return { id, arguments: parsed.searchParams.get(argumentsParam) ?? "" };
}
