import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { TileScheduler } from "../scheduler/scheduler.js";

/** Dwell between automatic steps, in ms: a fixed value or a random range. */
export type TileInterval = number | readonly [number, number];

export function pickInterval(interval: TileInterval, random: () => number): number {
  if (typeof interval === "number") return interval;
  const [min, max] = interval;
  return Math.round(min + random() * Math.max(0, max - min));
}

/**
 * Whether automatic tile motion should run: not paused, not hovered or focused (the content under the user must
 * hold still and its accessible name stable), on screen (IntersectionObserver) and in a visible document.
 */
export function useMotionAllowed(ref: RefObject<HTMLElement | null>, paused: boolean): boolean {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const enter = (): void => setHovered(true);
    const leave = (): void => setHovered(false);
    const focusIn = (): void => setFocused(true);
    const focusOut = (event: FocusEvent): void => {
      if (!element.contains(event.relatedTarget as Node | null)) setFocused(false);
    };
    element.addEventListener("pointerenter", enter);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("focusin", focusIn);
    element.addEventListener("focusout", focusOut);
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? true));
      observer.observe(element);
    }
    const visibility = (): void => setDocumentVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", visibility);
    return () => {
      element.removeEventListener("pointerenter", enter);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("focusin", focusIn);
      element.removeEventListener("focusout", focusOut);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [ref]);

  return !paused && !hovered && !focused && visible && documentVisible;
}

/**
 * Calls `step` after each dwell while `active`; the dwell restarts whenever `active` turns on or `resetKey`
 * changes. Returns nothing; all timing goes through the injected scheduler.
 */
export function useTileTimer(
  scheduler: TileScheduler,
  active: boolean,
  interval: TileInterval,
  step: () => void,
  resetKey: unknown,
): void {
  const latest = useRef(step);
  latest.current = step;
  const intervalKey = typeof interval === "number" ? interval : `${interval[0]}-${interval[1]}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: intervalKey stands for interval; resetKey restarts the dwell
  useEffect(() => {
    if (!active) return;
    let cancel = (): void => undefined;
    const arm = (): void => {
      cancel = scheduler.schedule(() => {
        latest.current();
        arm();
      }, pickInterval(interval, () => scheduler.random()));
    };
    arm();
    return () => cancel();
  }, [scheduler, active, intervalKey, resetKey]);
}
