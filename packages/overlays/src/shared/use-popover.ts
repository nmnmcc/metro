import { useControllableState, useEvent } from "@nmnmcc/metro-core";
import { bindPopoverMotion, startPopoverMotion, useEnterTransition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useCallback, useEffect, useState } from "react";
import type { RefCallback } from "react";

export interface PopoverStateOptions {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Whether this popover uses the anchored popup motion. */
  anchored?: boolean;
  /** Runs once the popover is in the top layer (move focus here). */
  onShow?: ((element: HTMLElement) => void) | undefined;
  /** Runs synchronously while the popover is about to leave the top layer, before focus returns. */
  onBeforeHide?: ((element: HTMLElement) => void) | undefined;
  /** Runs once the popover left the top layer. */
  onHide?: ((element: HTMLElement) => void) | undefined;
}

export interface PopoverState {
  open: boolean;
  animateEnter: boolean;
  setOpen: (open: boolean) => void;
  element: HTMLElement | null;
  ref: RefCallback<HTMLElement>;
}

/**
 * Keeps React state and a native popover (`popover="auto" | "hint" | "manual"`) in sync. The platform owns light
 * dismiss, Esc, the top layer and the return of focus; React owns the controlled `open` value.
 */
export function usePopoverState({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  anchored = true,
  onShow,
  onBeforeHide,
  onHide,
}: PopoverStateOptions): PopoverState {
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const animateEnter = useEnterTransition(open);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const shown = useEvent((target: HTMLElement) => onShow?.(target));
  const hiding = useEvent((target: HTMLElement) => onBeforeHide?.(target));
  const hidden = useEvent((target: HTMLElement) => onHide?.(target));
  const sync = useEvent((next: boolean) => setOpen(next));
  const animatePopup = useEvent((node: HTMLElement, opening: boolean): MotionPlayback | undefined => {
    if (!anchored || (opening && !animateEnter)) return;
    const from = getComputedStyle(node).getPropertyValue("--metro-popup-from").trim() || "0 0";
    return startPopoverMotion(node, opening, { from });
  });

  const ref = useCallback<RefCallback<HTMLElement>>(
    (node) => {
      setElement(node);
      if (!node) return;
      return bindPopoverMotion(node, {
        play(opening, event) {
          if (!opening) hiding(node);
          if (!event.defaultPrevented) return animatePopup(node, opening);
          return undefined;
        },
        onToggle(opening) {
          sync(opening);
          if (opening) shown(node);
          else hidden(node);
        },
      });
    },
    [animatePopup, hidden, hiding, shown, sync],
  );

  useEffect(() => {
    if (!element?.isConnected) return;
    const isOpen = element.matches(":popover-open");
    if (open && !isOpen) element.showPopover();
    else if (!open && isOpen) element.hidePopover();
  }, [element, open]);

  return { open, animateEnter, setOpen, element, ref };
}
