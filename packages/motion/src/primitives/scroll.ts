import { motionPreference, playbackResult } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves } from "./timing.js";

/**
 * Tweens a number, such as a scroll position, on animation frames with a Metro curve. Canceling leaves the last
 * position in place. With reduced motion it jumps to `to` at once.
 */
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

/**
 * Calls `update` now and on each native scroll of `element`, for parallax and position tracking. The axis is not
 * used yet; `update` reads the position it needs.
 */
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
