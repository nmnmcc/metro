import { useLayoutEffect, useRef } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { flickDistance, outerRadius, stopsOf, zoneAt } from "./geometry.js";
import type { RadialPoint, RadialRing, RadialStop, RadialZone } from "./geometry.js";

interface RadialInputOptions {
  open: boolean;
  /** The menu's element; its box gives the center the pointer angles are measured from. */
  root: HTMLElement | null;
  ring: RadialRing;
  rtl: boolean;
  hot: number | null;
  focusStop: RadialStop | null;
  setHot: (slot: number | null) => void;
  setFocusStop: (stop: RadialStop) => void;
  show: (focus: boolean) => void;
  back: (focus: boolean) => void;
  collapse: (focus: boolean) => void;
  dismiss: () => void;
  activate: (stop: RadialStop, fromKeyboard: boolean) => void;
  focusStopElement: (stop: RadialStop | undefined) => void;
}

interface Press {
  id: number;
  x: number;
  y: number;
  zone: RadialZone;
  moved: boolean;
  opening: boolean;
}

interface RadialInput {
  /** Whether a pointer is pressed on the menu. */
  pressing: () => boolean;
  handlers: {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (event: PointerEvent<HTMLDivElement>) => void;
    onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => void;
    onPointerLeave: () => void;
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  };
}

/** Movement that turns a press into a drag across the ring. */
const dragDistance = 8;

/**
 * Pointer and keyboard input for a radial menu. A press on the closed button opens it; a release on a wedge runs it,
 * a release on the rim (or a flick from the center) opens the wedge's ring, and a tap on the center steps back. A
 * mouse highlights wedges on hover, and touch and pen highlight them while pressed.
 */
export function useRadialInput(options: RadialInputOptions): RadialInput {
  const { open, root, ring, rtl, hot, focusStop, setHot, setFocusStop } = options;
  const press = useRef<Press | null>(null);
  useLayoutEffect(() => {
    if (!open) press.current = null;
  }, [open]);
  useLayoutEffect(() => {
    if (!root) return;
    return () => {
      press.current = null;
    };
  }, [root]);

  const zone = (event: PointerEvent): RadialZone => {
    const box = root?.getBoundingClientRect();
    if (!box?.width) return { kind: "center" };
    const center: RadialPoint = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    return zoneAt(
      { x: event.clientX, y: event.clientY },
      center,
      ring.items.length,
      rtl,
      box.width / (2 * outerRadius),
    );
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0 || press.current) return;
    const at: RadialZone = open ? zone(event) : { kind: "center" };
    if (at.kind === "slot" && at.outside) {
      options.dismiss();
      return;
    }
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, zone: at, moved: false, opening: !open };
    event.currentTarget.setPointerCapture(event.pointerId);
    // Keep focus and the caret in the content while the pointer works the menu.
    event.preventDefault();
    if (!open) options.show(false);
    else if (at.kind === "slot" && ring.items[at.slot]) setHot(at.slot);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const pressed = press.current;
    if (pressed && pressed.id !== event.pointerId) return;
    if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > dragDistance) {
      pressed.moved = true;
    }
    if (!open || (!pressed && event.pointerType !== "mouse")) return;
    const at = zone(event);
    const slot = at.kind === "slot" && !at.outside && ring.items[at.slot] ? at.slot : null;
    if (slot !== hot) setHot(slot);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    const pressed = press.current;
    if (pressed?.id !== event.pointerId) return;
    press.current = null;
    if (event.pointerType !== "mouse") setHot(null);
    if (!open) return;
    const at = zone(event);
    if (at.kind === "center") {
      if (!pressed.opening && (pressed.zone.kind === "center" || !pressed.moved)) options.back(false);
      return;
    }
    const travelled = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y);
    if (pressed.zone.kind === "center" && travelled < flickDistance) return;
    const item = ring.items[at.slot];
    if (!item || (at.outside && (pressed.zone.kind !== "center" || !item.items))) return;
    options.activate({ slot: at.slot, part: at.rim && item.items ? "more" : "item" }, false);
  };

  const cancelPress = (event: PointerEvent<HTMLDivElement>): void => {
    if (press.current?.id !== event.pointerId) return;
    press.current = null;
    setHot(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!open) return;
    const stops = stopsOf(ring);
    const index = focusStop
      ? stops.findIndex((stop) => stop.slot === focusStop.slot && stop.part === focusStop.part)
      : -1;
    let next: number;
    switch (event.key) {
      case rtl ? "ArrowLeft" : "ArrowRight":
      case "ArrowDown":
        next = index < 0 ? 0 : (index + 1) % stops.length;
        break;
      case rtl ? "ArrowRight" : "ArrowLeft":
      case "ArrowUp":
        next = index < 0 ? stops.length - 1 : (index - 1 + stops.length) % stops.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = stops.length - 1;
        break;
      case "Tab":
        event.preventDefault();
        options.collapse(true);
        return;
      default:
        return;
    }
    event.preventDefault();
    const stop = stops[next];
    if (!stop) return;
    setFocusStop(stop);
    if (ring.dial) setHot(stop.slot);
    options.focusStopElement(stop);
  };

  return {
    pressing: () => press.current !== null,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: cancelPress,
      onLostPointerCapture: cancelPress,
      onPointerLeave: () => {
        if (!press.current) setHot(null);
      },
      onKeyDown,
    },
  };
}
