import { useCallback, useLayoutEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { useEvent } from "./use-event.js";

/** Options for `usePressAndHold`. */
export interface PressAndHoldOptions {
  /** Runs once the pointer has been held without moving. */
  onHold: (point: { x: number; y: number; pointerType: string }) => void;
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
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onPointerLeave: () => void;
  /** Blocks the click that follows a completed hold. */
  onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => void;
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
  const origin = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const notifyHold = useEvent(onHold);
  const cancel = useCallback((): void => {
    clearTimeout(timer.current);
    origin.current = null;
  }, []);
  // Drop a pending hold when the target becomes disabled or unmounts.
  useLayoutEffect(() => (disabled ? undefined : cancel), [cancel, disabled]);

  return {
    onPointerDown: (event) => {
      held.current = false;
      if (disabled || event.pointerType === "mouse" || !event.isPrimary) return;
      const point = { x: event.clientX, y: event.clientY, pointerType: event.pointerType };
      origin.current = point;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        held.current = true;
        origin.current = null;
        notifyHold(point);
      }, delay);
    },
    onPointerMove: (event) => {
      const start = origin.current;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > tolerance) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onClickCapture: (event) => {
      if (!held.current) return;
      held.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
