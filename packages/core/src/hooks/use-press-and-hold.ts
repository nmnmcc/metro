import { useCallback, useLayoutEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { useEvent } from "./use-event.js";

/** Options for `usePressAndHold`. */
export interface PressAndHoldOptions {
  /** Runs once the pointer has been held without moving. */
  onHold: (point: { x: number; y: number; pointerType: string; pointerId: number }) => void;
  /** Hold duration in ms (Metro press-and-hold engages after roughly 0.5–1 s). */
  delay?: number;
  /** Movement (CSS px) that cancels the hold, matching the 2.7 mm tap/pan threshold. */
  tolerance?: number;
  disabled?: boolean;
}

/** Pointer handlers to spread onto the element that can be held. */
export interface PressAndHold {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event?: { pointerId: number }) => void;
  onPointerCancel: (event?: { pointerId: number }) => void;
  onPointerLeave: (event?: { pointerId: number }) => void;
  /** Blocks the click that follows a completed hold. */
  onClickCapture: (event: {
    detail?: number;
    nativeEvent?: Event;
    preventDefault: () => void;
    stopPropagation: () => void;
  }) => void;
}

/**
 * Detects press and hold with touch or pen, which opens local commands in Metro. A mouse uses a right click
 * instead. The hold cancels if the pointer moves past the tap threshold, and the click that follows a hold is
 * blocked.
 */
export function usePressAndHold({
  onHold,
  delay = 800,
  tolerance = 10.2,
  disabled = false,
}: PressAndHoldOptions): PressAndHold {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const origin = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const held = useRef<number | null>(null);
  const tracking = useRef<AbortController | null>(null);
  const notifyHold = useEvent(onHold);
  const cancel = useCallback((event?: { pointerId: number }): void => {
    if (event && origin.current?.pointerId !== event.pointerId) return;
    clearTimeout(timer.current);
    origin.current = null;
    tracking.current?.abort();
    tracking.current = null;
  }, []);
  // Drop a pending hold when the target becomes disabled or unmounts.
  useLayoutEffect(() => (disabled ? undefined : cancel), [cancel, disabled]);

  return {
    onPointerDown: (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      const { pointerId, pointerType } = event;
      if (held.current === pointerId || pointerType === "mouse") held.current = null;
      if (disabled || origin.current || (pointerType !== "touch" && pointerType !== "pen")) return;
      const point = { x: event.clientX, y: event.clientY, pointerType, pointerId };
      origin.current = point;
      const controller = new AbortController();
      tracking.current = controller;
      event.currentTarget.ownerDocument.defaultView?.addEventListener("blur", () => cancel(), {
        signal: controller.signal,
      });
      timer.current = setTimeout(() => {
        cancel();
        held.current = pointerId;
        notifyHold(point);
      }, delay);
    },
    onPointerMove: (event) => {
      const start = origin.current;
      if (
        start?.pointerId === event.pointerId &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > tolerance
      )
        cancel(event);
    },
    onPointerUp: cancel,
    onPointerCancel: (event) => {
      cancel(event);
      if (!event || held.current === event.pointerId) held.current = null;
    },
    onPointerLeave: cancel,
    onClickCapture: (event) => {
      const pointer = event.nativeEvent;
      if (
        held.current === null ||
        event.detail === 0 ||
        (pointer && "pointerId" in pointer && pointer.pointerId !== held.current)
      )
        return;
      held.current = null;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
