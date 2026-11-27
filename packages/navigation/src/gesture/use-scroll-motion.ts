import { createMotionController } from "@nmnmcc/metro-motion";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { animateScroll, forwardScroll } from "./scroller.js";
import type { ScrollAxis } from "./scroller.js";

interface ScrollPlayback {
  readonly target: RefObject<number | null>;
  readonly cancel: (restoreSnap?: boolean) => void;
  readonly play: (destination: number, onRest: (element: HTMLElement, position: number) => void) => void;
}

/** Owns the programmatic motion of a native snap scroller while leaving touch inertia to the browser. */
export function useScrollMotion(ref: RefObject<HTMLElement | null>, axis: ScrollAxis): ScrollPlayback {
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
    (destination: number, onRest: (element: HTMLElement, position: number) => void): void => {
      const element = ref.current;
      if (!element) return;
      cancel(false);
      element.dataset["metroSettling"] = "";
      const playback = animateScroll(element, axis, destination);
      target.current = destination;
      controller.replace(playback, () => {
        onRest(element, forwardScroll(element, axis));
        if (controller.current === playback) cancel();
      });
    },
    [ref, axis, cancel, controller],
  );

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const pointer = (event: PointerEvent): void => {
      if (target.current !== null && (event.pointerType === "touch" || event.pointerType === "pen")) cancel();
    };
    const wheel = (event: WheelEvent): void => {
      const primary = axis === "x" ? Math.abs(event.deltaX) : Math.abs(event.deltaY);
      const secondary = axis === "x" ? Math.abs(event.deltaY) : Math.abs(event.deltaX);
      if (target.current !== null && !event.ctrlKey && primary > secondary) cancel();
    };
    element.addEventListener("pointerdown", pointer);
    element.addEventListener("wheel", wheel, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", pointer);
      element.removeEventListener("wheel", wheel);
      cancel(false);
      delete element.dataset["metroSettling"];
    };
  }, [ref, axis, cancel]);

  return { target, cancel, play };
}
