import type { MotionPlayback } from "./run.js";

/** Holds one playback at a time for a surface. */
export interface MotionController {
  /** The playback that owns the surface now. */
  readonly current: MotionPlayback | undefined;
  /** Cancels the current playback and takes `playback`. `onFinished` runs only if it ends while still current. */
  replace: (playback?: MotionPlayback, onFinished?: () => void) => void;
  /** Cancels the current playback. */
  cancel: () => void;
}

/** Owns a single transition and only delivers completion for the current intent. */
export function createMotionController(): MotionController {
  let active: MotionPlayback | undefined;
  let revision = 0;
  const replace = (playback?: MotionPlayback, onFinished?: () => void): void => {
    if (active === playback) return;
    const request = ++revision;
    const previous = active;
    active = playback;
    previous?.cancel();
    if (playback && onFinished) {
      void (async () => {
        if ((await playback.finished) && request === revision) onFinished();
      })();
    }
  };
  return {
    get current() {
      return active;
    },
    replace,
    cancel: () => replace(),
  };
}
