import { animate, cancelFrame, frame, scroll } from "motion";
import type { Easing } from "motion";
import { ignoreResult, motionEase, reducedMotion } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves } from "./timing.js";

/** Starts a cancellable position tween. Canceling leaves the most recently rendered position in place. */
export function animatePosition(
  from: number,
  to: number,
  update: (position: number) => void,
  duration = 333,
  ease: Easing = motionEase(curves.decelerate),
): MotionPlayback {
  if (reducedMotion() || to === from || duration <= 0) {
    update(to);
    return { finished: Promise.resolve(true), cancel() {} };
  }
  let resolve: (finished: boolean) => void = ignoreResult;
  const promise = new Promise<boolean>((settle) => {
    resolve = settle;
  });
  const animation = animate(from, to, {
    duration: duration / 1000,
    ease,
    onUpdate: update,
    onComplete: () => resolve(true),
  });
  return {
    finished: promise,
    cancel() {
      animation.stop();
      resolve(false);
    },
  };
}

/** Subscribes a scroll-linked effect to a native scroller through Motion. */
export function observeScroll(element: HTMLElement, axis: "x" | "y", update: () => void): () => void {
  update();
  // Read the position from the scroller so its logical RTL coordinates match pointer and keyboard navigation.
  return scroll((_progress, _info) => update(), { container: element, axis });
}

/** Schedules one update on Motion's frame loop. */
export function scheduleMotionFrame(update: () => void): () => void {
  frame.update(update);
  return () => cancelFrame(update);
}
