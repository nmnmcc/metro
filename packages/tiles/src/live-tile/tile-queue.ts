import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { layoutForSize, validateTileContent } from "../content/tile-content.js";
import type { FormFactor, TileContent, TileSize } from "../content/tile-content.js";
import { systemScheduler } from "../scheduler/scheduler.js";
import type { TileScheduler } from "../scheduler/scheduler.js";
import { isRecord } from "../shared/guards.js";

/** One live tile update. */
export interface TileNotification {
  readonly content: TileContent;
  /** With the queue on, an update replaces the queued one with the same tag (1–16 characters). */
  readonly tag?: string;
  /** When the update leaves the tile (ms since the epoch). */
  readonly expires?: number;
  /** Personal content: hidden on public surfaces. */
  readonly private?: boolean;
}

/** An update delivered at a set time. */
export interface ScheduledTileNotification extends TileNotification {
  /** Delivery time (ms since the epoch). */
  readonly at: number;
  /** Names it for `unschedule` (generated when left out). */
  readonly id?: string;
}

/** An update as held by the queue. */
export interface QueuedTileNotification {
  /** Unique per delivery; a replacement gets a new key. */
  readonly key: string;
  readonly content: TileContent;
  readonly tag?: string;
  readonly expires?: number;
  readonly deliveredAt: number;
  readonly private: boolean;
}

/** A scheduled update waiting for its delivery time. */
export interface PendingTileNotification extends Omit<QueuedTileNotification, "key" | "deliveredAt"> {
  readonly id: string;
  readonly at: number;
}

/** A tile queue's saved state: plain data, so it can be stored and passed to `<LiveTile queue>`. */
export interface TileQueueState {
  /** Keep up to five. Put the newest first. */
  readonly notifications: readonly QueuedTileNotification[];
  readonly scheduled: readonly PendingTileNotification[];
  /** Whether each size cycles through the queue (otherwise it shows the newest update). */
  readonly cycle: Readonly<Record<"medium" | "wide" | "large", boolean>>;
  /** `false` after the user turns the live tile off: the tile shows its default face. */
  readonly enabled: boolean;
}

/** How often a feed is polled. */
export type PollInterval = "half-hour" | "hour" | "six-hours" | "twelve-hours" | "day" | number;

/** Options for `createTileQueue` and `useTileQueue`. */
export interface TileQueueOptions {
  /** Clock for expiry, scheduled delivery and polling (default `systemScheduler`). */
  scheduler?: TileScheduler;
  /**
   * A tile goes back to its default face once an update is too old. The default age limit is 7 days. Set
   * `Infinity` to keep updates until they expire.
   */
  staleAfter?: number;
  /** Saves the queue, schedule and settings (validated on load), for example, `localStorage`. */
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  /** Storage key. Default: `metro-tile-queue`. */
  storageKey?: string;
  /** `fetch` for polled feeds. */
  fetch?: (input: string) => Promise<Pick<Response, "ok" | "status" | "json">>;
  /** Reports problems with the feed or storage. */
  onError?: (error: unknown) => void;
}

/** The most updates a tile cycles through. */
export const tileQueueLength = 5;
const maxTagLength = 16;
const day = 86_400_000;
const intervals: Readonly<Record<Exclude<PollInterval, number>, number>> = {
  "half-hour": 1_800_000,
  hour: 3_600_000,
  "six-hours": 21_600_000,
  "twelve-hours": 43_200_000,
  day,
};

function checkTag(tag: string | undefined): void {
  if (tag !== undefined && (tag.length === 0 || tag.length > maxTagLength)) {
    throw new RangeError(`A tile update tag must be 1–${maxTagLength} characters, not "${tag}"`);
  }
}

const finite = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** Validates a tile update from any source (feed, storage). */
export function validateTileNotification(value: unknown): TileNotification {
  if (!isRecord(value)) throw new TypeError("A tile update is { content, tag?, expires?, private? }");
  const content = validateTileContent(value["content"]);
  const tag = value["tag"];
  if (tag !== undefined && typeof tag !== "string") throw new TypeError("A tile update tag is text");
  checkTag(tag);
  const expires = value["expires"];
  if (expires !== undefined && (typeof expires !== "number" || !Number.isFinite(expires)))
    throw new TypeError("expires is a time in ms since the epoch");
  const personal = value["private"];
  if (personal !== undefined && typeof personal !== "boolean") throw new TypeError("private is true or false");
  return {
    content,
    ...(tag === undefined ? {} : { tag }),
    ...(expires === undefined ? {} : { expires }),
    ...(personal === undefined ? {} : { private: personal }),
  };
}

/** A live tile's update queue. */
export interface TileQueue {
  /** Shows an update on the tile. */
  readonly push: (notification: TileNotification) => void;
  /** Removes every update; the tile shows its default face. */
  readonly clear: () => void;
  /** Turns cycling through the queue on or off, for every size or the given ones. */
  readonly setCycling: (cycle: boolean, sizes?: readonly ("medium" | "wide" | "large")[]) => void;
  /** Set an update time and return the update ID. */
  readonly schedule: (notification: ScheduledTileNotification) => string;
  readonly unschedule: (id: string) => void;
  /** Turns live updates off (the tile shows its default face) or back on. */
  readonly setEnabled: (enabled: boolean) => void;
  /**
   * Polls one feed, or up to five (each filling one queue slot, tagged by position, with cycling on), for a JSON
   * update `{ content, tag?, expires?, private? }`, starting at `start` (default now). Replaces any running poll.
   */
  readonly poll: (urls: string | readonly string[], options: { every: PollInterval; start?: number }) => void;
  readonly stopPolling: () => void;
  /** Pauses expiry, delivery and polling (for example, while the owning component is unmounted). */
  readonly suspend: () => void;
  /** Catches up on expiry and delivery and restarts timers and polling after `suspend`. */
  readonly resume: () => void;
  /** Stops timers and polling for good. */
  readonly dispose: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => TileQueueState;
}

/**
 * Use `push` to show an update. If cycling is on for a size, show the five newest in turn. A matching `tag`
 * replaces the queued update. Remove updates at their expiry or when they get too old (one week by default). Show
 * scheduled updates at their set times. The queue can read JSON updates from a feed. Use `clear` to show the
 * default face again. Read the plain state data with `useSyncExternalStore`.
 */
export function createTileQueue(options: TileQueueOptions = {}): TileQueue {
  return makeTileQueue(options, "active");
}

type QueueStatus = "active" | "suspended" | "disposed";

function makeTileQueue(options: TileQueueOptions, status: QueueStatus): TileQueue {
  const scheduler = options.scheduler ?? systemScheduler;
  const staleAfter = options.staleAfter ?? 7 * day;
  if (!(staleAfter >= 0)) throw new RangeError("The tile update age limit must be nonnegative");
  const storageKey = options.storageKey ?? "metro-tile-queue";
  const listeners = new Set<() => void>();
  const runtime = {
    state: {
      notifications: [],
      scheduled: [],
      cycle: { medium: false, wide: false, large: false },
      enabled: true,
    } as TileQueueState,
    status,
    sequence: 0,
    cancelTimer: undefined as (() => void) | undefined,
    cancelPoll: undefined as (() => void) | undefined,
    poll: undefined as [readonly string[], { every: PollInterval; start?: number }] | undefined,
  };
  const key = (prefix: string): string =>
    `${prefix}${scheduler.now().toString(36)}-${(runtime.sequence++).toString(36)}`;
  let restoreNeedsSave = false;
  let storageFailure: { error: unknown } | undefined;

  const reportStorageFailure = (): void => {
    if (!storageFailure) return;
    const { error } = storageFailure;
    storageFailure = undefined;
    try {
      options.storage?.removeItem(storageKey);
    } catch {
      // Storage unavailable; start empty.
    }
    options.onError?.(error);
  };
  const save = (): void => {
    restoreNeedsSave = false;
    if (!options.storage) return;
    try {
      options.storage.setItem(
        storageKey,
        JSON.stringify({
          version: 1,
          notifications: runtime.state.notifications.map(({ key: _key, ...entry }) => entry),
          scheduled: runtime.state.scheduled,
          cycle: runtime.state.cycle,
          enabled: runtime.state.enabled,
        }),
      );
    } catch (error) {
      options.onError?.(error);
    }
  };
  const emit = (): void => {
    reportStorageFailure();
    save();
    for (const listener of listeners) listener();
  };
  const arm = (): void => {
    runtime.cancelTimer?.();
    runtime.cancelTimer = undefined;
    if (runtime.status !== "active") return;
    const times = [
      ...runtime.state.notifications.flatMap((entry) => [
        entry.expires ?? Number.POSITIVE_INFINITY,
        entry.deliveredAt + staleAfter,
      ]),
      ...runtime.state.scheduled.map((entry) => entry.at),
    ].filter(Number.isFinite);
    if (times.length === 0) return;
    const delay = Math.max(0, Math.min(...times) - scheduler.now());
    runtime.cancelTimer = scheduler.schedule(tick, delay);
  };
  const commit = (state: TileQueueState): void => {
    runtime.state = state;
    emit();
    arm();
  };

  const isLive = (entry: Pick<QueuedTileNotification, "expires" | "deliveredAt">, now: number): boolean =>
    (entry.expires === undefined || entry.expires > now) && now - entry.deliveredAt < staleAfter;

  const enqueue = (
    notifications: readonly QueuedTileNotification[],
    valid: TileNotification,
    deliveredAt: number,
  ): readonly QueuedTileNotification[] => {
    if (!isLive({ ...valid, deliveredAt }, deliveredAt)) return notifications;
    const tag = valid.tag;
    if (tag !== undefined && notifications.some((queued) => queued.tag === tag && queued.deliveredAt > deliveredAt)) {
      return notifications;
    }
    const entry: QueuedTileNotification = {
      key: key("n"),
      content: valid.content,
      ...(tag === undefined ? {} : { tag }),
      ...(valid.expires === undefined ? {} : { expires: valid.expires }),
      deliveredAt,
      private: valid.private ?? false,
    };
    const rest = notifications.filter((queued) => tag === undefined || queued.tag !== tag);
    return [entry, ...rest].toSorted((a, b) => b.deliveredAt - a.deliveredAt).slice(0, tileQueueLength);
  };

  const push = (notification: TileNotification): void => {
    const valid = validateTileNotification(notification);
    const notifications = enqueue(runtime.state.notifications, valid, scheduler.now());
    if (notifications !== runtime.state.notifications) commit({ ...runtime.state, notifications });
  };

  /** Applies the elapsed deadlines together so subscribers only see the final queue. */
  function tick(): void {
    const now = scheduler.now();
    const state = runtime.state;
    let notifications = state.notifications;
    const due = state.scheduled.filter((entry) => entry.at <= now);
    const scheduled = due.length > 0 ? state.scheduled.filter((entry) => entry.at > now) : state.scheduled;
    for (const entry of due) {
      notifications = enqueue(
        notifications.filter((queued) => isLive(queued, entry.at)),
        entry,
        entry.at,
      );
    }
    notifications = notifications.filter((entry) => isLive(entry, now));
    if (due.length === 0 && notifications.length === state.notifications.length) {
      if (runtime.status === "active" && restoreNeedsSave) save();
      arm();
      return;
    }
    const next = { ...state, notifications, scheduled };
    if (runtime.status === "active") commit(next);
    else {
      // The hook prepares its first snapshot during render. Persist it once the component mounts.
      runtime.state = next;
      restoreNeedsSave = true;
    }
  }

  const startPoll = (): void => {
    const poll = runtime.poll;
    if (runtime.status !== "active" || runtime.cancelPoll || !poll) return;
    const [urls, pollOptions] = poll;
    const abort = new AbortController();
    const fetcher =
      options.fetch ??
      (typeof fetch === "function" ? (input: string) => fetch(input, { signal: abort.signal }) : undefined);
    if (!fetcher) throw new Error("Polling tile feeds needs fetch");
    let cancelNext: (() => void) | undefined;
    const inFlight = new Set<number>();
    const fetchFeed = async (url: string, index: number): Promise<void> => {
      inFlight.add(index);
      try {
        const response = await fetcher(url);
        abort.signal.throwIfAborted();
        if (!response.ok) throw new Error(`Tile feed ${url} answered HTTP ${response.status}`);
        const data: unknown = await response.json();
        abort.signal.throwIfAborted();
        const update = validateTileNotification(data);
        push(urls.length > 1 ? { ...update, tag: `feed-${index + 1}` } : update);
      } catch (error) {
        if (!abort.signal.aborted) options.onError?.(error);
      } finally {
        inFlight.delete(index);
      }
    };
    const every = typeof pollOptions.every === "number" ? pollOptions.every : intervals[pollOptions.every];
    const schedule = (delay: number): void => {
      cancelNext = scheduler.schedule(() => {
        for (const [index, url] of urls.entries()) {
          if (abort.signal.aborted) return;
          if (!inFlight.has(index)) void fetchFeed(url, index);
        }
        if (!abort.signal.aborted) schedule(every);
      }, delay);
    };
    runtime.cancelPoll = () => {
      abort.abort();
      cancelNext?.();
    };
    schedule(Math.max(0, (pollOptions.start ?? scheduler.now()) - scheduler.now()));
  };
  const stopPolling = (): void => {
    runtime.poll = undefined;
    runtime.cancelPoll?.();
    runtime.cancelPoll = undefined;
  };
  const stopTimers = (): void => {
    runtime.cancelTimer?.();
    runtime.cancelTimer = undefined;
    runtime.cancelPoll?.();
    runtime.cancelPoll = undefined;
  };
  const setCycling = (
    cycle: boolean,
    sizes: readonly ("medium" | "wide" | "large")[] = ["medium", "wide", "large"],
  ): void => {
    commit({
      ...runtime.state,
      cycle: { ...runtime.state.cycle, ...Object.fromEntries(sizes.map((size) => [size, cycle])) },
    });
  };

  if (options.storage) {
    try {
      const raw = options.storage.getItem(storageKey);
      if (raw) runtime.state = readStoredQueue(JSON.parse(raw), () => key("n"));
    } catch (error) {
      storageFailure = { error };
    }
  }
  if (runtime.status === "active") reportStorageFailure();
  tick();

  const hasScheduled = (id: string): boolean => runtime.state.scheduled.some((entry) => entry.id === id);
  const newScheduledId = (): string => {
    let id = key("s");
    while (hasScheduled(id)) id = key("s");
    return id;
  };
  return {
    push,
    clear: () => commit({ ...runtime.state, notifications: [] }),
    setCycling,
    schedule: (notification) => {
      const valid = validateTileNotification(notification);
      if (finite(notification.at) === undefined) throw new TypeError("at is a time in ms since the epoch");
      const id = notification.id ?? newScheduledId();
      if (hasScheduled(id)) throw new RangeError(`An update with id "${id}" is already scheduled`);
      const pending: PendingTileNotification = {
        id,
        at: notification.at,
        content: valid.content,
        ...(valid.tag === undefined ? {} : { tag: valid.tag }),
        ...(valid.expires === undefined ? {} : { expires: valid.expires }),
        private: valid.private ?? false,
      };
      commit({ ...runtime.state, scheduled: [...runtime.state.scheduled, pending].toSorted((a, b) => a.at - b.at) });
      return id;
    },
    unschedule: (id) =>
      commit({ ...runtime.state, scheduled: runtime.state.scheduled.filter((entry) => entry.id !== id) }),
    setEnabled: (enabled) => commit({ ...runtime.state, enabled }),
    poll: (urls, pollOptions) => {
      const list = typeof urls === "string" ? [urls] : urls;
      if (list.length === 0 || list.length > tileQueueLength) throw new RangeError(`Poll 1–${tileQueueLength} feeds`);
      if (typeof pollOptions.every === "number" && (!Number.isFinite(pollOptions.every) || pollOptions.every <= 0))
        throw new RangeError("The poll interval must be finite and positive");
      if (pollOptions.start !== undefined && !Number.isFinite(pollOptions.start))
        throw new RangeError("The poll start must be a finite time in ms since the epoch");
      if (runtime.status === "disposed") return;
      stopPolling();
      runtime.poll = [[...list], { ...pollOptions }];
      startPoll();
      if (list.length > 1) setCycling(true);
    },
    stopPolling,
    suspend: () => {
      if (runtime.status === "disposed") return;
      runtime.status = "suspended";
      stopTimers();
    },
    resume: () => {
      if (runtime.status === "disposed") return;
      runtime.status = "active";
      reportStorageFailure();
      tick();
      startPoll();
    },
    dispose: () => {
      runtime.status = "disposed";
      stopTimers();
      runtime.poll = undefined;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => runtime.state,
  };
}

/** Saved entries that are objects; anything else is dropped. */
const records = (value: unknown): Readonly<Record<string, unknown>>[] =>
  Array.isArray(value) ? value.filter(isRecord) : [];

/** A saved update, or `undefined` when it is no longer valid. */
function savedNotification(entry: unknown): TileNotification | undefined {
  try {
    return validateTileNotification(entry);
  } catch {
    return undefined;
  }
}

/** Validates saved queue state; throws on an unknown document, drops invalid entries. */
function readStoredQueue(data: unknown, nextKey: () => string): TileQueueState {
  if (!isRecord(data) || data["version"] !== 1) throw new TypeError("Unsupported tile queue storage format");
  const notifications = records(data["notifications"]).flatMap((entry): QueuedTileNotification[] => {
    const valid = savedNotification(entry);
    const deliveredAt = finite(entry["deliveredAt"]);
    if (!valid || deliveredAt === undefined) return [];
    return [
      {
        key: nextKey(),
        content: valid.content,
        ...(valid.tag === undefined ? {} : { tag: valid.tag }),
        ...(valid.expires === undefined ? {} : { expires: valid.expires }),
        deliveredAt,
        private: valid.private ?? false,
      },
    ];
  });
  const scheduled = records(data["scheduled"]).flatMap((entry): PendingTileNotification[] => {
    const valid = savedNotification(entry);
    const at = finite(entry["at"]);
    if (!valid || at === undefined || typeof entry["id"] !== "string") return [];
    return [
      {
        id: entry["id"],
        at,
        content: valid.content,
        ...(valid.tag === undefined ? {} : { tag: valid.tag }),
        ...(valid.expires === undefined ? {} : { expires: valid.expires }),
        private: valid.private ?? false,
      },
    ];
  });
  const cycle = isRecord(data["cycle"]) ? data["cycle"] : {};
  return {
    notifications: notifications.slice(0, tileQueueLength),
    scheduled: scheduled.toSorted((a, b) => a.at - b.at),
    cycle: { medium: cycle["medium"] === true, wide: cycle["wide"] === true, large: cycle["large"] === true },
    enabled: data["enabled"] !== false,
  };
}

/** Where the tile is shown, for `visibleTileNotifications`. */
export interface VisibleTileOptions {
  readonly formFactor: FormFactor;
  /** Hide updates marked `private`. */
  readonly publicSurface?: boolean;
}

/**
 * The updates a tile of `size` shows, newest first: with cycling on for that size, every queued update with
 * content for it; otherwise the newest that has. Empty when live updates are off or nothing applies (the tile
 * shows its default face). The desktop small tile never shows updates.
 */
export function visibleTileNotifications(
  state: TileQueueState,
  size: TileSize,
  { formFactor, publicSurface = false }: VisibleTileOptions,
): readonly QueuedTileNotification[] {
  if (!state.enabled) return [];
  const eligible = state.notifications.filter(
    (entry) => !(publicSurface && entry.private) && layoutForSize(entry.content, size, formFactor) !== undefined,
  );
  const cycling = size === "small" ? false : state.cycle[size];
  return cycling ? eligible : eligible.slice(0, 1);
}

/** The live tile queue as a hook: its current state (plain data for `<LiveTile queue>`) and its actions. */
export interface TileQueueHandle {
  readonly state: TileQueueState;
  readonly push: (notification: TileNotification) => void;
  readonly clear: () => void;
  readonly setCycling: (cycle: boolean, sizes?: readonly ("medium" | "wide" | "large")[]) => void;
  readonly schedule: (notification: ScheduledTileNotification) => string;
  readonly unschedule: (id: string) => void;
  readonly setEnabled: (enabled: boolean) => void;
  readonly poll: (urls: string | readonly string[], options: { every: PollInterval; start?: number }) => void;
  readonly stopPolling: () => void;
}

/**
 * A live tile update queue for the component's lifetime: `push` updates, cycle through up to five, expire and
 * schedule them, poll a feed. Timers pause while the component is unmounted.
 */
export function useTileQueue(options: TileQueueOptions = {}): TileQueueHandle {
  const [queue] = useState(() => makeTileQueue(options, "suspended"));
  useEffect(() => {
    queue.resume();
    return () => queue.suspend();
  }, [queue]);
  const state = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  return useMemo(
    () => ({
      state,
      push: queue.push,
      clear: queue.clear,
      setCycling: queue.setCycling,
      schedule: queue.schedule,
      unschedule: queue.unschedule,
      setEnabled: queue.setEnabled,
      poll: queue.poll,
      stopPolling: queue.stopPolling,
    }),
    [queue, state],
  );
}
