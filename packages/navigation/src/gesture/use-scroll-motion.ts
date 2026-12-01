import { createMotionController } from "@nmnmcc/metro-motion";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { lockAxis } from "./gesture.js";
import { animateScroll, forwardScroll } from "./scroller.js";
import type { ScrollAxis } from "./scroller.js";

interface ScrollPlayback {
  readonly target: RefObject<number | null>;
  readonly cancel: (restoreSnap?: boolean) => void;
  readonly play: (destination: number, onRest?: (element: HTMLElement, position: number) => void) => void;
}

/** Owns the programmatic motion of a native snap scroller while leaving touch inertia to the browser. */
export function useScrollMotion(
  ref: RefObject<HTMLElement | null>,
  axis: ScrollAxis,
  onScroll?: (element: HTMLElement) => void,
): ScrollPlayback {
  const [controller] = useState(createMotionController);
  const target = useRef<number | null>(null);
  const cancel = useCallback(
    (restoreSnap = true): void => {
      controller.cancel();
      target.current = null;
      const element = ref.current;
      if (restoreSnap && element) delete element.dataset["metroSettling"];
    },
    [controller, ref],
  );

  const play = useCallback(
    (destination: number, onRest?: (element: HTMLElement, position: number) => void): void => {
      const element = ref.current;
      if (!element) return;
      cancel(false);
      element.dataset["metroSettling"] = "";
      const playback = animateScroll(element, axis, destination, onScroll);
      target.current = destination;
      controller.replace(playback, () => {
        onRest?.(element, forwardScroll(element, axis));
        if (controller.current === playback) cancel();
      });
    },
    [ref, axis, cancel, controller, onScroll],
  );

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let pointer: { id: number; x: number; y: number } | null = null;
    const down = (event: PointerEvent): void => {
      if (event.isPrimary && (event.pointerType === "touch" || event.pointerType === "pen")) {
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }
    };
    const move = (event: PointerEvent): void => {
      if (pointer?.id !== event.pointerId) return;
      const direction = lockAxis(event.clientX - pointer.x, event.clientY - pointer.y);
      if (!direction) return;
      pointer = null;
      if (direction === axis && target.current !== null) cancel();
    };
    const release = (event: PointerEvent): void => {
      if (pointer?.id === event.pointerId) pointer = null;
    };
    const wheel = (event: WheelEvent): void => {
      const primary = axis === "x" ? Math.abs(event.deltaX) : Math.abs(event.deltaY);
      const secondary = axis === "x" ? Math.abs(event.deltaY) : Math.abs(event.deltaX);
      if (target.current !== null && !event.ctrlKey && primary > secondary) cancel();
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("wheel", wheel, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", release);
      element.removeEventListener("pointercancel", release);
      element.removeEventListener("wheel", wheel);
      cancel(false);
      delete element.dataset["metroSettling"];
    };
  }, [ref, axis, cancel]);

  return { target, cancel, play };
}
