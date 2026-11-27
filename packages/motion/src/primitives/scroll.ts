import { motionPreference, playbackResult } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves } from "./timing.js";

/** Starts a can be canceled position tween. Canceling leaves the last rendered position in place. */
export function animatePosition(
  from: number,
  to: number,
  update: (position: number) => void,
  duration = 333,
  ease: string | readonly [number, number, number, number] | ((progress: number) => number) = curves.decelerate,
): MotionPlayback {
  const preference = motionPreference();
  if (preference?.matches || to === from || duration <= 0) {
    update(to);
    return { finished: Promise.resolve(true), cancel() {} };
  }
  const completion = playbackResult();
  // Use the browser's CSS timing model for the same curves on scroll positions and animated elements.
  const easing =
    typeof ease === "function" ? undefined : typeof ease === "string" ? ease : `cubic-bezier(${ease.join(",")})`;
  const effect = easing === undefined ? undefined : new KeyframeEffect(null, [], { duration, easing });
  const timing = effect ? new Animation(effect) : undefined;
  let started: number | undefined;
  let frame = requestAnimationFrame(tick);
  function tick(time: number): void {
    started ??= time;
    const elapsed = time - started;
    if (preference?.matches || elapsed >= duration) {
      update(to);
      completion.resolve(true);
      return;
    }
    if (timing) timing.currentTime = elapsed;
    const progress =
      typeof ease === "function" ? ease(elapsed / duration) : (effect?.getComputedTiming().progress ?? 0);
    frame = requestAnimationFrame(tick);
    update(from + (to - from) * progress);
  }
  return {
    finished: completion.promise,
    cancel() {
      cancelAnimationFrame(frame);
      completion.resolve(false);
    },
  };
}

/** Tracks native scroll in logical coordinates through the caller's update. */
export function observeScroll(element: HTMLElement, _axis: "x" | "y", update: () => void): () => void {
  update();
  element.addEventListener("scroll", update, { passive: true });
  return () => element.removeEventListener("scroll", update);
}

/** Schedules one update before the next paint. */
export function scheduleMotionFrame(update: () => void): () => void {
  const frame = requestAnimationFrame(update);
  return () => cancelAnimationFrame(frame);
}
