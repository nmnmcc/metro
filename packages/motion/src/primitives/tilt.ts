import { reducedMotion, startMotion } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves } from "./timing.js";

export interface TiltOptions {
  /** Largest rotation, in radians (Metro: 0.3). */
  maxAngle?: number;
  /** Largest press depth, in CSS px (Metro: 25). */
  maxDepression?: number;
  /** Return animation, in ms. */
  returnDuration?: number;
}

/**
 * Tilt effect: while pressed, the element leans in 3D toward the press point and sinks; the further from the
 * center, the more it tilts and the less it sinks. Follows the pointer and springs back on release.
 * Returns a cleanup function.
 */
export function attachTilt(
  element: HTMLElement,
  { maxAngle = 0.3, maxDepression = 25, returnDuration = 333 }: TiltOptions = {},
): () => void {
  let pointer: number | null = null;
  let returning: MotionPlayback | null = null;
  const originalTransition = element.style.transition;
  const originalTransform = element.style.transform;

  const apply = (clientX: number, clientY: number): void => {
    const rect = element.getBoundingClientRect();
    const halfW = rect.width / 2 || 1;
    const halfH = rect.height / 2 || 1;
    // Normalized offset from center, clamped to the element.
    const nx = Math.max(-1, Math.min(1, (clientX - rect.left - halfW) / halfW));
    const ny = Math.max(-1, Math.min(1, (clientY - rect.top - halfH) / halfH));
    const distance = Math.min(1, Math.hypot(nx, ny));
    // Pressing the right side pushes it away: rotateY negative; pressing the bottom: rotateX positive.
    const rotateY = -nx * maxAngle;
    const rotateX = ny * maxAngle;
    const depth = (1 - distance) * maxDepression;
    const perspective = Math.max(rect.width, rect.height) * 2;
    element.style.transition = "none";
    element.style.transform = `perspective(${perspective}px) rotateX(${rotateX}rad) rotateY(${rotateY}rad) translateZ(${-depth}px)`;
  };

  const release = (): void => {
    if (pointer === null) return;
    pointer = null;
    const from = element.style.transform;
    element.style.transform = originalTransform;
    const to = getComputedStyle(element).transform;
    const playback = startMotion(element, [{ transform: from }, { transform: to }], {
      duration: returnDuration,
      easing: curves.decelerate,
    });
    returning = playback;
    void (async () => {
      await playback.finished;
      if (returning !== playback) return;
      returning = null;
      element.style.transition = originalTransition;
    })();
  };

  const down = (event: PointerEvent): void => {
    if (reducedMotion() || pointer !== null || !event.isPrimary || event.button > 0) return;
    if (element.matches(":disabled, [aria-disabled='true']")) return;
    returning?.cancel();
    returning = null;
    pointer = event.pointerId;
    apply(event.clientX, event.clientY);
  };
  const move = (event: PointerEvent): void => {
    if (event.pointerId === pointer) apply(event.clientX, event.clientY);
  };
  const up = (event: PointerEvent): void => {
    if (event.pointerId === pointer) release();
  };

  element.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  element.addEventListener("lostpointercapture", release);
  return () => {
    element.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    element.removeEventListener("lostpointercapture", release);
    returning?.cancel();
    returning = null;
    element.style.transition = originalTransition;
    element.style.transform = originalTransform;
  };
}
