import { useEvent } from "@nmnmcc/metro-core";
import { useEffect } from "react";
import type { RefObject } from "react";

import { createVelocityTracker, lockAxis, panSlop } from "./gesture.js";

export interface DragHandlers {
  /** The control's main axis. Pans that start along the other axis are left to the browser (vertical scroll). */
  axis: "x" | "y";
  /** Runs once the pointer has moved past the pan slop along `axis`. Return `false` to refuse the pan. */
  onStart: (event: PointerEvent) => boolean | undefined;
  /** Physical delta along `axis` (px) since the pan started. */
  onMove: (delta: number, event: PointerEvent) => void;
  /** Pan ended: physical delta (px) and speed at release (px/ms) along `axis`. */
  onEnd: (delta: number, velocity: number) => void;
  disabled?: boolean;
  /**
   * Pointer types this hook pans with. Touch and pen pans of native scrollers are left to the browser (they get
   * the platform's own inertia); the mouse, which cannot pan a scroller, is handled here.
   */
  pointerTypes?: readonly string[];
}

/** Elements whose own pointer gestures must win over the control's pan. */
const ownGestures =
  "input:not([type='button'],[type='submit'],[type='reset'],[type='checkbox'],[type='radio']),textarea,select,[contenteditable]:not([contenteditable='false']),[data-metro-no-swipe]";

function swallowClick(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Direct manipulation along one axis for Panorama, Pivot and FlipView: pans follow the pointer 1:1 after the pan
 * slop, report a speed at release, and swallow the click that ends a pan so a pan that starts on a link does not
 * open it.
 */
export function useDrag(ref: RefObject<HTMLElement | null>, handlers: DragHandlers): void {
  const start = useEvent(handlers.onStart);
  const move = useEvent(handlers.onMove);
  const end = useEvent(handlers.onEnd);
  const { axis, disabled = false, pointerTypes = ["mouse"] } = handlers;
  const types = pointerTypes.join(" ");

  useEffect(() => {
    const element = ref.current;
    if (!element || disabled) return;
    const document = element.ownerDocument;
    let pointer: number | null = null;
    let origin = { x: 0, y: 0 };
    let panning = false;
    let delta = 0;
    const tracker = createVelocityTracker();

    const coordinate = (event: PointerEvent): number => (axis === "x" ? event.clientX : event.clientY);

    const release = (): void => {
      pointer = null;
      panning = false;
      delete element.dataset["metroPanning"];
    };

    const suppressClick = (): void => {
      const { defaultView } = element.ownerDocument;
      if (!defaultView) return;
      defaultView.addEventListener("click", swallowClick, { capture: true, once: true });
      // A pan on an element that does not fire click must not swallow the next real click.
      setTimeout(() => defaultView.removeEventListener("click", swallowClick, { capture: true }), 0);
    };

    const down = (event: PointerEvent): void => {
      if (pointer !== null || !event.isPrimary || !types.split(" ").includes(event.pointerType)) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.target instanceof Element && event.target.closest(ownGestures)) return;
      pointer = event.pointerId;
      origin = { x: event.clientX, y: event.clientY };
      panning = false;
      delta = 0;
      tracker.reset();
      tracker.add(event.timeStamp, coordinate(event));
    };

    const moved = (event: PointerEvent): void => {
      if (event.pointerId !== pointer) return;
      if (!panning) {
        const locked = lockAxis(event.clientX - origin.x, event.clientY - origin.y, panSlop);
        if (locked === null) return;
        if (locked !== axis || start(event) === false) {
          pointer = null;
          return;
        }
        panning = true;
        element.dataset["metroPanning"] = "";
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic pointers cannot be captured; moves still arrive while the pointer stays over the control.
        }
      }
      event.preventDefault();
      delta = coordinate(event) - (axis === "x" ? origin.x : origin.y);
      tracker.add(event.timeStamp, coordinate(event));
      move(delta, event);
    };

    const up = (event: PointerEvent): void => {
      if (event.pointerId !== pointer) return;
      const wasPanning = panning;
      if (wasPanning) {
        tracker.add(event.timeStamp, coordinate(event));
        delta = coordinate(event) - (axis === "x" ? origin.x : origin.y);
      }
      const velocity = wasPanning ? tracker.velocity(event.timeStamp) : 0;
      release();
      if (wasPanning) {
        suppressClick();
        end(delta, velocity);
      }
    };

    const cancel = (event: PointerEvent): void => {
      if (event.pointerId !== pointer) return;
      const wasPanning = panning;
      release();
      // Cancel springs back from the rendered position without committing the unfinished gesture.
      if (wasPanning) end(0, 0);
    };

    // Links and images start a native drag on mouse pans; the control pans instead.
    const dragStart = (event: DragEvent): void => {
      if (pointer !== null) event.preventDefault();
    };

    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", moved);
    // The mouse can be released outside the scroller before the pan crosses the slop and captures it.
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", cancel, true);
    element.addEventListener("lostpointercapture", cancel);
    element.addEventListener("dragstart", dragStart);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", moved);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", cancel, true);
      element.removeEventListener("lostpointercapture", cancel);
      element.removeEventListener("dragstart", dragStart);
      delete element.dataset["metroPanning"];
    };
  }, [ref, axis, disabled, types, start, move, end]);
}
