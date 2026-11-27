import { useEvent, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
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
 * hold still and its accessible name stable), on screen, in a visible document, and permitted by reduced motion.
 */
export function useMotionAllowed(element: HTMLElement | null, paused: boolean): boolean {
  const reduced = usePrefersReducedMotion();
  const [visibleElement, setVisibleElement] = useState<HTMLElement | null>(null);
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!element) return () => undefined;
      const document = element.ownerDocument;
      const events = ["pointerenter", "pointerleave", "focus", "blur"];
      for (const event of events) element.addEventListener(event, onChange);
      document.addEventListener("visibilitychange", onChange);
      return () => {
        for (const event of events) element.removeEventListener(event, onChange);
        document.removeEventListener("visibilitychange", onChange);
      };
    },
    [element],
  );
  const getSnapshot = useCallback((): boolean => {
    if (!element) return false;
    const document = element.ownerDocument;
    const canHover = document.defaultView?.matchMedia("(any-hover: hover)").matches;
    return (
      document.visibilityState !== "hidden" &&
      !element.contains(document.activeElement) &&
      !(canHover && element.matches(":hover"))
    );
  }, [element]);
  const idle = useSyncExternalStore(subscribe, getSnapshot, () => false);
  const Observer = element?.ownerDocument.defaultView?.IntersectionObserver;
  useEffect(() => {
    if (!element || !Observer) return;
    const observer = new Observer(([entry]) => setVisibleElement(entry?.isIntersecting ? element : null));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, Observer]);
  return idle && (!Observer || visibleElement === element) && !paused && !reduced;
}

/**
 * Calls `step` after a dwell. The next dwell starts after the new face commits or motion is resumed.
 */
export function useTileTimer(
  scheduler: TileScheduler,
  active: boolean,
  interval: TileInterval,
  step: () => void,
  resetKey: unknown,
): void {
  const advance = useEvent((key: unknown) => {
    if (active && Object.is(key, resetKey)) step();
  });
  const [min, max] = typeof interval === "number" ? [interval, interval] : interval;
  useEffect(() => {
    if (!active) return;
    return scheduler.schedule(
      () => advance(resetKey),
      pickInterval(min === max ? min : [min, max], () => scheduler.random()),
    );
  }, [scheduler, active, min, max, advance, resetKey]);
}
