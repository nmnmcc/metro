import { useEvent } from "@nmnmcc/metro-core";
import { useEffect } from "react";
import type { RefObject } from "react";

/**
 * Light dismiss for an anchored flyout (METRO.md §5) in addition to the Popover API's own: Esc and a press
 * outside close it, Esc returns focus to the control that opened it (METRO.md §10), and Tab out of it closes it.
 * Covers input the browser does not treat as a user gesture.
 */
export function useDismiss(
  open: boolean,
  panel: RefObject<HTMLElement | null>,
  trigger: RefObject<HTMLElement | null>,
  close: () => void,
): void {
  const onClose = useEvent(close);
  useEffect(() => {
    if (!open) return;
    const inside = (target: EventTarget | null): boolean =>
      target instanceof Node &&
      (panel.current?.contains(target) === true || trigger.current?.contains(target) === true);
    const onPointerDown = (event: PointerEvent): void => {
      if (!inside(event.target)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
      trigger.current?.focus();
    };
    const onFocusOut = (event: FocusEvent): void => {
      if (event.relatedTarget !== null && !inside(event.relatedTarget)) onClose();
    };
    const element = panel.current;
    document.addEventListener("pointerdown", onPointerDown, true);
    element?.addEventListener("keydown", onKeyDown);
    element?.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      element?.removeEventListener("keydown", onKeyDown);
      element?.removeEventListener("focusout", onFocusOut);
    };
  }, [open, panel, trigger, onClose]);
}

/** Shows or hides a `popover` element, ignoring elements already in that state. */
export function setPopover(element: HTMLElement | null, open: boolean, source?: HTMLElement | null): void {
  if (!element || typeof element.showPopover !== "function") return;
  const showing = element.matches(":popover-open");
  if (open && !showing) element.showPopover(source ? { source } : undefined);
  else if (!open && showing) element.hidePopover();
}
