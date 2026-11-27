import { useEvent } from "@nmnmcc/metro-core";
import { useEffect } from "react";
import type { RefObject } from "react";

/**
 * Use the Popover API to close this flyout on an outside press or Esc. This hook also handles input the browser
 * does not treat as a user gesture. Esc returns focus to the opener, and Tab out of the flyout closes it.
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
