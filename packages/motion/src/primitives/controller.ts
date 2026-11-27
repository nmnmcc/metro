import type { MotionPlayback } from "./run.js";

export interface MotionController {
  readonly current: MotionPlayback | undefined;
  replace(playback?: MotionPlayback, onFinished?: () => void): void;
  cancel(): void;
}

/** Owns a single transition and only delivers completion for the current intent. */
export function createMotionController(): MotionController {
  let active: MotionPlayback | undefined;
  const replace = (playback?: MotionPlayback, onFinished?: () => void): void => {
    if (active === playback) return;
    const previous = active;
    active = playback;
    previous?.cancel();
    if (playback && onFinished) {
      void (async () => {
        if ((await playback.finished) && active === playback) onFinished();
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
