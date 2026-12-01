/**
 * Clock for everything in this package that changes on its own: update expiry and scheduled delivery, queue
 * cycling and peeks, flips, cycles and hub tile animation. Inject `createManualScheduler` to drive them
 * deterministically in tests and stories.
 */
export interface TileScheduler {
  /** Current time in ms since the epoch. */
  readonly now: () => number;
  /** Runs `callback` after `delay` ms; returns a cancel function. */
  readonly schedule: (callback: () => void, delay: number) => () => void;
  /** Uniform random number in [0, 1). */
  readonly random: () => number;
}

/** Largest delay `setTimeout` accepts; longer waits are chained. */
const maxDelay = 2_147_483_647;

/** The real clock: `Date.now`, `setTimeout` and `Math.random`. */
export const systemScheduler: TileScheduler = {
  now: () => Date.now(),
  schedule: (callback, delay) => {
    const due = Date.now() + Math.max(0, delay);
    let handle: ReturnType<typeof setTimeout> | undefined;
    const arm = (): void => {
      const remaining = due - Date.now();
      handle = setTimeout(remaining > maxDelay ? arm : callback, Math.min(Math.max(0, remaining), maxDelay));
    };
    arm();
    return () => clearTimeout(handle);
  },
  random: () => Math.random(),
};

/** A scheduler whose time moves only when told to, with a seeded random sequence. */
export interface ManualTileScheduler extends TileScheduler {
  /** Moves time forward by `ms`, running every callback that falls due, in order. */
  readonly advance: (ms: number) => void;
  /** Moves time to the next pending callback and runs it (and any due at the same instant). */
  readonly runNext: () => void;
  /** Number of pending callbacks. */
  readonly pending: () => number;
}

interface Task {
  readonly due: number;
  readonly callback: () => void;
}

/** Creates a `ManualTileScheduler` starting at `now` (default 27 Nov 2026 09:00 UTC) with a mulberry32 `seed`. */
export function createManualScheduler(options: { now?: number; seed?: number } = {}): ManualTileScheduler {
  const state = {
    time: options.now ?? Date.UTC(2026, 10, 27, 9),
    seed: options.seed ?? 1,
    tasks: [] as Task[],
  };
  const advance = (ms: number): void => {
    const target = state.time + Math.max(0, ms);
    // Tasks stay sorted by due time, then by the order they were scheduled.
    for (let task = state.tasks[0]; task && task.due <= target; task = state.tasks[0]) {
      state.tasks = state.tasks.slice(1);
      state.time = Math.max(state.time, task.due);
      task.callback();
    }
    state.time = target;
  };
  return {
    now: () => state.time,
    schedule: (callback, delay) => {
      const task: Task = { due: state.time + Math.max(0, delay), callback };
      // `toSorted` is stable, so tasks due at the same time run in the order they were scheduled.
      state.tasks = [...state.tasks, task].toSorted((a, b) => a.due - b.due);
      return () => {
        state.tasks = state.tasks.filter((entry) => entry !== task);
      };
    },
    random: () => {
      // mulberry32; `>>> 0` keeps the state a 32-bit integer.
      state.seed = (state.seed + 0x6d_2b_79_f5) >>> 0;
      const first = Math.imul(state.seed ^ (state.seed >>> 15), 1 | state.seed);
      const second = (first + Math.imul(first ^ (first >>> 7), 61 | first)) ^ first;
      return ((second ^ (second >>> 14)) >>> 0) / 4_294_967_296;
    },
    advance,
    runNext: () => {
      const [task] = state.tasks;
      if (task) advance(task.due - state.time);
    },
    pending: () => state.tasks.length,
  };
}
