import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

/** At 96 CSS px per inch, 2.7 mm of movement tells a tap from a pan or a cross-slide. */
export const CROSS_SLIDE_SELECT = 10.2;
/**
 * Past the selection zone, friction slows the item at a "speed bump." A slide beyond 11 mm starts a drag. This is
 * also the base size of a touch target and its gap.
 */
export const CROSS_SLIDE_REARRANGE = 41.6;
/** Largest hint offset of an item following a cross-slide (desktop selection hint: 23 px). */
const HINT = 23;

export type CrossSlideState = "idle" | "selecting" | "speed-bump";

export interface CrossSlideOptions {
  /** Scroll axis of the collection; the cross-slide runs at a right angle to it. */
  axis: "horizontal" | "vertical";
  /** Commits a selection when the finger lifts inside the selection zone. */
  onSelect: () => void;
  /** Starts a drag once the slide passes the rearrange threshold (only when reordering is allowed). */
  onRearrange?: ((event: PointerEvent, origin: { x: number; y: number }) => void) | undefined;
  disabled?: boolean;
}

export interface CrossSlide {
  readonly state: CrossSlideState;
  /** Offset of the item across the scroll axis, in CSS px. */
  readonly offset: number;
  readonly handlers: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
    onLostPointerCapture: (event: ReactPointerEvent<HTMLElement>) => void;
  };
  /** True right after a cross-slide or a drag, so the trailing click is ignored. */
  consumeClick: () => boolean;
}

/**
 * With touch, slide across the scroll axis within a 90° zone to preview selection. Lifting the finger applies the
 * choice. Moving along the scroll axis first pans the list. A longer slide past the speed bump starts a drag when
 * the item can move.
 */
export function useCrossSlide({ axis, onSelect, onRearrange, disabled = false }: CrossSlideOptions): CrossSlide {
  const [state, setState] = useState<CrossSlideState>("idle");
  const [offset, setOffset] = useState(0);
  const gesture = useRef<{ id: number; x: number; y: number; cross: boolean } | null>(null);
  const consumed = useRef(false);

  const clear = (): void => {
    gesture.current = null;
    setState("idle");
    setOffset(0);
  };

  const measure = (event: { clientX: number; clientY: number }): { along: number; across: number } | null => {
    const start = gesture.current;
    if (!start) return null;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    return axis === "vertical" ? { along: dy, across: dx } : { along: dx, across: dy };
  };

  return {
    state,
    offset,
    consumeClick: () => {
      const value = consumed.current;
      consumed.current = false;
      return value;
    },
    handlers: {
      onPointerDown: (event) => {
        consumed.current = false;
        if (disabled || event.pointerType !== "touch" || !event.isPrimary) return;
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, cross: false };
      },
      onPointerMove: (event) => {
        const start = gesture.current;
        const delta = measure(event);
        if (!start || !delta || start.id !== event.pointerId) return;
        const along = Math.abs(delta.along);
        const across = Math.abs(delta.across);
        if (!start.cross) {
          if (Math.max(along, across) < CROSS_SLIDE_SELECT) return;
          // The first move is along the scroll axis. Let the browser pan.
          if (along >= across) {
            clear();
            return;
          }
          start.cross = true;
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // The pointer may already be gone (synthetic events); the gesture still works without capture.
          }
        }
        if (across >= CROSS_SLIDE_REARRANGE && across > along && onRearrange) {
          const origin = { x: start.x, y: start.y };
          clear();
          consumed.current = true;
          onRearrange(event.nativeEvent, origin);
          return;
        }
        const inZone = across >= CROSS_SLIDE_SELECT && across > along;
        setState(inZone ? (across >= CROSS_SLIDE_SELECT * 2 ? "speed-bump" : "selecting") : "idle");
        // The item follows the finger up to the hint offset, then drags with friction (speed bump).
        const follow = across <= HINT ? across : HINT + (across - HINT) * 0.25;
        setOffset(Math.sign(delta.across) * follow);
      },
      onPointerUp: (event) => {
        const start = gesture.current;
        const delta = measure(event);
        if (!start || !delta || start.id !== event.pointerId) return;
        if (start.cross) {
          consumed.current = true;
          const along = Math.abs(delta.along);
          const across = Math.abs(delta.across);
          if (!disabled && across >= CROSS_SLIDE_SELECT && across > along) onSelect();
        }
        clear();
      },
      onPointerCancel: (event) => {
        if (event.pointerId === gesture.current?.id) clear();
      },
      onLostPointerCapture: (event) => {
        if (gesture.current?.cross && event.pointerId === gesture.current.id) clear();
      },
    },
  };
}
