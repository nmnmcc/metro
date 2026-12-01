import { motionPreference, startMotion } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves } from "./timing.js";

/** Tilt strength and timing. The defaults match Metro. */
export interface TiltOptions {
  /** Largest rotation, in radians (Metro: 0.3). */
  maxAngle?: number;
  /** Largest press depth, in CSS px (Metro: 25). */
  maxDepression?: number;
  /** Return animation, in ms. */
  returnDuration?: number;
}

/**
 * Tilt effect: while pressed, the pressed side moves away from the viewer. The further from the center,
 * the more the element tilts and the less it sinks as a whole. Follows the pointer and springs back on release.
 * Returns a cleanup function.
 */
export function attachTilt(
  element: HTMLElement,
  { maxAngle = 0.3, maxDepression = 25, returnDuration = 333 }: TiltOptions = {},
): () => void {
  const view = element.ownerDocument.defaultView;
  if (!view) return () => {};
  const preference = motionPreference(view);
  let pointer: number | null = null;
  let returning: MotionPlayback | null = null;
  const originalTransition = element.style.transition;
  const originalTransform = element.style.transform;

  const reset = (): void => {
    if (pointer === null && !returning) return;
    pointer = null;
    returning?.cancel();
    returning = null;
    element.style.transform = originalTransform;
    // Apply the reset while transitions are still disabled.
    void view.getComputedStyle(element).getPropertyValue("transform");
    element.style.transition = originalTransition;
  };

  const apply = (clientX: number, clientY: number): void => {
    const rect = element.getBoundingClientRect();
    const halfW = rect.width / 2 || 1;
    const halfH = rect.height / 2 || 1;
    // Normalized offset from center, clamped to the element.
    const nx = Math.max(-1, Math.min(1, (clientX - rect.left - halfW) / halfW));
    const ny = Math.max(-1, Math.min(1, (clientY - rect.top - halfH) / halfH));
    const distance = Math.min(1, Math.hypot(nx, ny));
    // Positive Y rotation pushes the right side into negative Z. Negative X rotation does the same for the bottom.
    const rotateY = nx * maxAngle;
    const rotateX = -ny * maxAngle;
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
    const to = view.getComputedStyle(element).transform;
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
    if (preference?.matches || pointer !== null || !event.isPrimary || event.button !== 0) return;
    if (element.matches(":disabled, [aria-disabled='true'], [data-disabled]")) return;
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
  const reduce = (event: MediaQueryListEvent): void => {
    if (event.matches) reset();
  };

  element.addEventListener("pointerdown", down);
  view.addEventListener("pointermove", move, { passive: true });
  view.addEventListener("pointerup", up);
  view.addEventListener("pointercancel", up);
  view.addEventListener("blur", reset);
  element.addEventListener("lostpointercapture", up);
  preference?.addEventListener("change", reduce);
  return () => {
    element.removeEventListener("pointerdown", down);
    view.removeEventListener("pointermove", move);
    view.removeEventListener("pointerup", up);
    view.removeEventListener("pointercancel", up);
    view.removeEventListener("blur", reset);
    element.removeEventListener("lostpointercapture", up);
    preference?.removeEventListener("change", reduce);
    reset();
  };
}
