import { systemScheduler } from "../scheduler/scheduler.js";
import type { TileScheduler } from "../scheduler/scheduler.js";

/**
 * Hub tile faces: `expanded` shows the image; `semiexpanded` drops the title panel partway over it; `collapsed`
 * shows the title panel; `flipped` shows the back (message or notification).
 */
export type HubTileState = "expanded" | "semiexpanded" | "collapsed" | "flipped";

/** What the animator needs from a mounted hub tile. */
export interface HubTileRegistration {
  readonly group: string;
  /** A title is set, so the tile can drop its title panel (expanded → semiexpanded → collapsed). */
  canDrop(): boolean;
  /** A back face is set (the message, or the notification when it shows instead), so the tile can flip. */
  canFlip(): boolean;
  /** Small tiles never animate. */
  small(): boolean;
  /** `false` while the tile should hold still (off screen, hovered, focused, reduced motion). */
  active?(): boolean;
  getState(): HubTileState;
  setState(state: HubTileState): void;
  /** Frozen when it mounts. */
  readonly frozen: boolean;
}

/** Ticks a tile rests after animating before it can be picked again. */
const waitingPipelineSteps = 3;

/**
 * Move hub tiles at different times. The first tick is 2.5 s after a tile mounts. Each later tick waits 100–3000
 * ms, picked at random in steps of 100 ms. It picks a ready tile at random. The title drop goes expanded →
 * semiexpanded → collapsed → expanded. The flip goes expanded → flipped → expanded. Pick at random if both are
 * possible, then let the tile rest for three ticks. Small tiles and tiles without a title or back face stay still,
 * as do frozen tiles. Pass a scheduler to control the clock in tests.
 */
export interface HubTileAnimator {
  /** Registers a mounted tile; returns the function that unregisters it. */
  readonly register: (tile: HubTileRegistration) => () => void;
  /** Whether the tile is frozen. */
  readonly frozen: (tile: HubTileRegistration) => boolean;
  readonly freeze: (tile: HubTileRegistration) => void;
  readonly unfreeze: (tile: HubTileRegistration) => void;
  /** Freezes every tile in `group`, including tiles registered later. */
  readonly freezeGroup: (group: string) => void;
  /** Releases the group's freeze. Individually frozen tiles stay frozen. */
  readonly unfreezeGroup: (group: string) => void;
  /** Notifies when freeze state changes (for useSyncExternalStore). */
  readonly subscribe: (listener: () => void) => () => void;
}

/** Creates a hub tile animator; inject a manual scheduler for tests. */
export function createHubTileAnimator(options: { scheduler?: TileScheduler } = {}): HubTileAnimator {
  const scheduler = options.scheduler ?? systemScheduler;
  const listeners = new Set<() => void>();
  const individuallyFrozen = new Set<HubTileRegistration>();
  const frozenGroups = new Set<string>();
  const pools = {
    enabled: [] as HubTileRegistration[],
    frozen: [] as HubTileRegistration[],
    stalled: [] as { tile: HubTileRegistration; counter: number }[],
    cancelTimer: undefined as (() => void) | undefined,
  };
  const emit = (): void => {
    for (const listener of listeners) listener();
  };
  const add = (list: HubTileRegistration[], tile: HubTileRegistration): void => {
    if (!list.includes(tile)) list.push(tile);
  };
  const remove = (list: HubTileRegistration[], tile: HubTileRegistration): void => {
    const index = list.indexOf(tile);
    if (index >= 0) list.splice(index, 1);
  };
  const unstall = (tile: HubTileRegistration): void => {
    pools.stalled = pools.stalled.filter((entry) => entry.tile !== tile);
  };
  const stop = (): void => {
    pools.cancelTimer?.();
    pools.cancelTimer = undefined;
  };
  const hasWork = (): boolean => pools.enabled.length > 0 || pools.stalled.length > 0;
  const ready = (tile: HubTileRegistration): boolean =>
    !tile.small() && tile.active?.() !== false && (tile.getState() !== "expanded" || tile.canDrop() || tile.canFlip());

  /** Moves one ready tile a step along its animation. */
  const animate = (tile: HubTileRegistration): void => {
    switch (tile.getState()) {
      case "expanded": {
        const canDrop = tile.canDrop();
        const canFlip = tile.canFlip();
        if (!canDrop && !canFlip) break;
        if (!canDrop) tile.setState("flipped");
        else if (canFlip) tile.setState(Math.floor(scheduler.random() * 2) === 0 ? "semiexpanded" : "flipped");
        else tile.setState("semiexpanded");
        break;
      }
      case "semiexpanded":
        tile.setState("collapsed");
        break;
      case "collapsed":
      case "flipped":
        tile.setState("expanded");
        break;
    }
  };

  const tick = (): void => {
    pools.cancelTimer = undefined;
    pools.stalled = pools.stalled.flatMap((entry) => {
      if (entry.counter > 0) return [{ ...entry, counter: entry.counter - 1 }];
      add(pools.enabled, entry.tile);
      return [];
    });
    const candidates = pools.enabled.filter(ready);
    const tile = candidates.length > 0 ? candidates[Math.floor(scheduler.random() * candidates.length)] : undefined;
    if (tile) {
      pools.stalled.push({ tile, counter: waitingPipelineSteps });
      remove(pools.enabled, tile);
      animate(tile);
    }
    arm((1 + Math.floor(scheduler.random() * 30)) * 100);
  };
  const arm = (delay: number): void => {
    if (hasWork() && !pools.cancelTimer) pools.cancelTimer = scheduler.schedule(tick, delay);
  };

  const freezeInPool = (tile: HubTileRegistration): void => {
    if (pools.frozen.includes(tile)) return;
    add(pools.frozen, tile);
    remove(pools.enabled, tile);
    unstall(tile);
    if (!hasWork()) stop();
    emit();
  };
  const unfreezeInPool = (tile: HubTileRegistration): void => {
    if (!pools.frozen.includes(tile) || individuallyFrozen.has(tile) || frozenGroups.has(tile.group)) return;
    add(pools.enabled, tile);
    remove(pools.frozen, tile);
    unstall(tile);
    arm(2500);
    emit();
  };

  return {
    register: (tile) => {
      if (tile.frozen) individuallyFrozen.add(tile);
      add(individuallyFrozen.has(tile) || frozenGroups.has(tile.group) ? pools.frozen : pools.enabled, tile);
      arm(2500);
      emit();
      return () => {
        individuallyFrozen.delete(tile);
        remove(pools.enabled, tile);
        remove(pools.frozen, tile);
        unstall(tile);
        if (!hasWork()) stop();
        emit();
      };
    },
    frozen: (tile) => pools.frozen.includes(tile),
    freeze: (tile) => {
      individuallyFrozen.add(tile);
      freezeInPool(tile);
    },
    unfreeze: (tile) => {
      individuallyFrozen.delete(tile);
      unfreezeInPool(tile);
    },
    freezeGroup: (group) => {
      frozenGroups.add(group);
      for (const tile of [...pools.enabled, ...pools.stalled.map((entry) => entry.tile)]) {
        if (tile.group === group) freezeInPool(tile);
      }
    },
    unfreezeGroup: (group) => {
      frozenGroups.delete(group);
      for (const tile of pools.frozen.slice()) {
        if (tile.group === group) unfreezeInPool(tile);
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The shared animator every hub tile uses unless given its own. */
export const hubTileAnimator: HubTileAnimator = createHubTileAnimator();

/** Stops hub tiles in `group` from animating (for example, while their hub section is off screen). */
export function freezeHubTiles(group: string, animator: HubTileAnimator = hubTileAnimator): void {
  animator.freezeGroup(group);
}

/** Releases the freeze for `group`. Individually frozen hub tiles stay frozen. */
export function unfreezeHubTiles(group: string, animator: HubTileAnimator = hubTileAnimator): void {
  animator.unfreezeGroup(group);
}
