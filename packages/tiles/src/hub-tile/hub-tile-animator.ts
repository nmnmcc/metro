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
  /** A title is set, so the tile can drop its title panel (Expanded → Semiexpanded → Collapsed). */
  canDrop(): boolean;
  /** A message (or, with DisplayNotification, a notification) is set, so the tile can flip. */
  canFlip(): boolean;
  /** Small tiles never animate. */
  isSmall(): boolean;
  /** `false` while the tile should hold still (off screen, hovered, focused, reduced motion). */
  active?(): boolean;
  getState(): HubTileState;
  setState(state: HubTileState): void;
  /** Frozen when it mounts. */
  readonly frozen: boolean;
}

/** Ticks a tile rests after animating before it can be picked again. */
const waitingPipelineSteps = 3;
/** Tiles animated per tick. */
const simultaneousAnimations = 1;

/**
 * Animates mounted hub tiles at random, so a hub feels alive without moving in step. The first tick comes 2.5 s
 * after a tile mounts; each later tick comes after a random 100–3000 ms (in 100 ms steps), picks one ready tile at
 * random and moves it along expanded → semiexpanded → collapsed → expanded (title drop) or expanded → flipped →
 * expanded (flip), choosing at random when both are possible; the tile then rests for three ticks. Small tiles
 * and tiles without a title or back content stay put; frozen tiles never animate. The scheduler is injectable
 * for deterministic tests.
 */
export interface HubTileAnimator {
  /** Registers a mounted tile; returns the function that unregisters it. */
  readonly register: (tile: HubTileRegistration) => () => void;
  /** `true` when the tile is frozen. */
  readonly isFrozen: (tile: HubTileRegistration) => boolean;
  readonly freeze: (tile: HubTileRegistration) => void;
  readonly unfreeze: (tile: HubTileRegistration) => void;
  /** Freezes every tile in `group`. */
  readonly freezeGroup: (group: string) => void;
  /** Unfreezes every tile in `group`. */
  readonly unfreezeGroup: (group: string) => void;
  /** Notifies when freeze state changes (for useSyncExternalStore). */
  readonly subscribe: (listener: () => void) => () => void;
}

/** Creates a hub tile animator (see {@link HubTileAnimator}); inject a manual scheduler for tests. */
export function createHubTileAnimator(options: { scheduler?: TileScheduler } = {}): HubTileAnimator {
  const scheduler = options.scheduler ?? systemScheduler;
  const listeners = new Set<() => void>();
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

  /** Moves one ready tile a step along its animation. */
  const animate = (tile: HubTileRegistration): void => {
    const inactive = tile.active?.() === false;
    switch (tile.getState()) {
      case "expanded": {
        const canDrop = tile.canDrop();
        const canFlip = tile.canFlip();
        if ((!canDrop && !canFlip) || tile.isSmall() || inactive) break;
        if (!canDrop) tile.setState("flipped");
        else if (!canFlip) tile.setState("semiexpanded");
        else tile.setState(Math.floor(scheduler.random() * 2) === 0 ? "semiexpanded" : "flipped");
        break;
      }
      case "semiexpanded":
        if (!inactive) tile.setState("collapsed");
        break;
      case "collapsed":
      case "flipped":
        if (!inactive) tile.setState("expanded");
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
    if (pools.enabled.length > 0) {
      for (let step = 0; step < simultaneousAnimations; step++) {
        const tile = pools.enabled[Math.floor(scheduler.random() * pools.enabled.length)];
        if (!tile) break;
        animate(tile);
        pools.stalled.push({ tile, counter: waitingPipelineSteps });
        remove(pools.enabled, tile);
      }
    } else if (pools.stalled.length === 0) {
      return;
    }
    pools.cancelTimer = scheduler.schedule(tick, (1 + Math.floor(scheduler.random() * 30)) * 100);
  };
  const restartTimer = (): void => {
    if (!pools.cancelTimer) pools.cancelTimer = scheduler.schedule(tick, 2500);
  };

  const freeze = (tile: HubTileRegistration): void => {
    add(pools.frozen, tile);
    remove(pools.enabled, tile);
    unstall(tile);
    emit();
  };
  const unfreeze = (tile: HubTileRegistration): void => {
    const known = pools.frozen.includes(tile) || pools.enabled.includes(tile) || pools.stalled.some((entry) => entry.tile === tile);
    if (!known) return;
    add(pools.enabled, tile);
    remove(pools.frozen, tile);
    unstall(tile);
    restartTimer();
    emit();
  };

  return {
    register: (tile) => {
      add(tile.frozen ? pools.frozen : pools.enabled, tile);
      restartTimer();
      emit();
      return () => {
        remove(pools.enabled, tile);
        remove(pools.frozen, tile);
        unstall(tile);
        if (pools.enabled.length === 0 && pools.stalled.length === 0) stop();
        emit();
      };
    },
    isFrozen: (tile) => pools.frozen.includes(tile),
    freeze,
    unfreeze,
    freezeGroup: (group) => {
      for (const tile of [...pools.enabled, ...pools.stalled.map((entry) => entry.tile)]) {
        if (tile.group === group) freeze(tile);
      }
    },
    unfreezeGroup: (group) => {
      for (const tile of [...pools.frozen]) {
        if (tile.group === group) unfreeze(tile);
      }
      restartTimer();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The shared animator every hub tile uses unless given its own. */
export const hubTileAnimator: HubTileAnimator = createHubTileAnimator();

/** Stops every hub tile in `group` from animating (e.g. while its hub section is off screen). */
export function freezeHubTiles(group: string, animator: HubTileAnimator = hubTileAnimator): void {
  animator.freezeGroup(group);
}

/** Lets every hub tile in `group` animate again. */
export function unfreezeHubTiles(group: string, animator: HubTileAnimator = hubTileAnimator): void {
  animator.unfreezeGroup(group);
}
