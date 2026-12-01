import { animatePosition, observeScroll } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";

import type { LinearKeyframe } from "./gesture.js";

/** Axis of a snapping scroller. */
export type ScrollAxis = "x" | "y";

/** `true` when the element lays out right to left. */
export function isRtl(element: Element): boolean {
  return getComputedStyle(element).direction === "rtl";
}

/** Scroll offset along the forward (reading) direction, positive in both writing directions. */
export function forwardScroll(element: HTMLElement, axis: ScrollAxis): number {
  if (axis === "y") return element.scrollTop;
  return isRtl(element) ? -element.scrollLeft : element.scrollLeft;
}

/** Largest forward scroll offset. */
export function scrollRange(element: HTMLElement, axis: ScrollAxis): number {
  return axis === "x"
    ? Math.max(0, element.scrollWidth - element.clientWidth)
    : Math.max(0, element.scrollHeight - element.clientHeight);
}

/** At once moves the scroller to a logical offset along the reading direction. */
export function scrollToForward(element: HTMLElement, axis: ScrollAxis, position: number): void {
  const options: ScrollToOptions = { behavior: "instant" };
  if (axis === "y") options.top = position;
  else options.left = isRtl(element) ? -position : position;
  element.scrollTo(options);
}

/** Size of the scrollport along the axis. */
export function viewportSize(element: HTMLElement, axis: ScrollAxis): number {
  return axis === "x" ? element.clientWidth : element.clientHeight;
}

/**
 * Whether a scrollable element between `target` and `root` can still scroll by `delta` on the block axis, so a
 * vertical wheel over a list inside a section scrolls the list instead of moving to the next section.
 */
export function nestedScrollCanTake(target: EventTarget | null, root: HTMLElement, delta: number): boolean {
  let element = target instanceof Element ? target : null;
  while (element && element !== root) {
    if (element instanceof HTMLElement) {
      const overflow = getComputedStyle(element).overflowY;
      if ((overflow === "auto" || overflow === "scroll") && element.scrollHeight > element.clientHeight) {
        const room =
          delta > 0 ? element.scrollHeight - element.clientHeight - element.scrollTop > 1 : element.scrollTop > 1;
        if (room) return true;
      }
    }
    element = element.parentElement;
  }
  return false;
}

/** Moves a scroller through Motion, from the current visible offset. The owner temporarily disables snapping. */
export function animateScroll(
  element: HTMLElement,
  axis: ScrollAxis,
  target: number,
  onScroll?: (element: HTMLElement) => void,
): MotionPlayback {
  const initial = forwardScroll(element, axis);
  const destination = Math.min(scrollRange(element, axis), Math.max(0, target));
  const sign = axis === "x" && isRtl(element) ? -1 : 1;
  const duration = Math.min(500, Math.max(180, Math.abs(destination - initial) / 2));
  return animatePosition(
    initial,
    destination,
    (position) => {
      if (axis === "x") element.scrollTo({ left: sign * position, behavior: "instant" });
      else element.scrollTo({ top: position, behavior: "instant" });
      onScroll?.(element);
    },
    duration,
  );
}

/**
 * Links a layer to the source scroll position. Keyframe values are translations toward
 * the start edge in px. Returns a cleanup function.
 */
export function linkToScroll(
  target: HTMLElement,
  source: HTMLElement,
  axis: ScrollAxis,
  frames: readonly LinearKeyframe[],
): () => void {
  const rtl = axis === "x" && isRtl(source);
  const translate = (value: number): string => (axis === "x" ? `${rtl ? value : -value}px 0` : `0 ${-value}px`);
  const original = target.style.translate;
  const update = (): void => {
    const range = scrollRange(source, axis);
    const position = axis === "y" ? source.scrollTop : rtl ? -source.scrollLeft : source.scrollLeft;
    const progress = range > 0 ? position / range : 0;
    target.style.translate = translate(sample(frames, progress));
  };
  const stop = observeScroll(source, axis, update);
  return () => {
    stop();
    target.style.translate = original;
  };
}

/** Value of linear keyframes at `progress` (0…1). */
export function sample(frames: readonly LinearKeyframe[], progress: number): number {
  const first = frames[0];
  if (!first) return 0;
  if (progress <= first.offset) return first.value;
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1];
    const b = frames[i];
    if (a && b && progress <= b.offset) {
      const span = b.offset - a.offset;
      return span > 0 ? a.value + ((b.value - a.value) * (progress - a.offset)) / span : b.value;
    }
  }
  return frames.at(-1)?.value ?? 0;
}
