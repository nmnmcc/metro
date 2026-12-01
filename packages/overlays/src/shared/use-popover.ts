import { useControllableState, useEvent } from "@nmnmcc/metro-core";
import { bindPopoverMotion, startPopoverMotion, useEnterTransition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { bindPanel } from "@ui-sdk/core";
import { useCallback, useLayoutEffect, useReducer, useState } from "react";
import type { RefCallback } from "react";

type Opening = "mount" | "instant" | "animate";

export interface PopoverStateOptions {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  source?: ((element: HTMLElement) => HTMLElement | undefined) | undefined;
  /** Whether this popover uses the anchored popup motion. */
  anchored?: boolean;
  /** Runs once the popover is in the top layer (move focus here). */
  onShow?: ((element: HTMLElement) => void) | undefined;
  /** Runs synchronously while the popover is about to leave the top layer, before focus returns. */
  onBeforeHide?: ((element: HTMLElement) => void) | undefined;
  /** Runs after the popover leaves the top layer. */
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
 * Keeps React state and a native popover (`popover="auto" | "hint" | "manual"`) in sync. The browser owns the top
 * layer and light dismiss, `@nmnmcc/metro-motion` plays the keyframes, and UI SDK's panel binding writes the presence
 * attributes and returns focus to the invoker.
 */
export function usePopoverState({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  source,
  anchored = true,
  onShow,
  onBeforeHide,
  onHide,
}: PopoverStateOptions): PopoverState {
  const [open, setState] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const animateEnter = useEnterTransition(open);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [nativeRevision, reconcile] = useReducer((revision: number) => revision + 1, 0);
  const show = useEvent((target: HTMLElement) => {
    const invoker = source?.(target);
    if (invoker) target.showPopover({ source: invoker });
    else target.showPopover();
  });
  const shown = useEvent((target: HTMLElement) => onShow?.(target));
  const hiding = useEvent((target: HTMLElement) => onBeforeHide?.(target));
  const hidden = useEvent((target: HTMLElement) => onHide?.(target));
  const setOpen = useEvent((next: boolean) => {
    if (openProp === undefined && element?.isConnected) {
      // Native toggles can happen more than once before their queued notification.
      const isOpen = element.matches(":popover-open");
      if (next === isOpen) return;
      if (!next) {
        element.hidePopover();
        return;
      }
      if (open) {
        show(element);
        return;
      }
    }
    setState(next);
  });
  const controlledClosed = useEvent(() => openProp === false);
  const requestOpening = useEvent(() => setState(true));
  const didToggle = useEvent((node: HTMLElement, opening: boolean) => {
    if (openProp !== undefined && openProp !== opening) reconcile();
    setState(opening);
    if (!opening) hidden(node);
  });
  const entering = useEvent(() => animateEnter);
  const animatePopup = useEvent((node: HTMLElement, opening: boolean): MotionPlayback | undefined => {
    if (!anchored || (opening && !animateEnter)) return;
    const from = getComputedStyle(node).getPropertyValue("--metro-popup-from").trim() || "0 0";
    return startPopoverMotion(node, opening, { from });
  });

  const ref = useCallback<RefCallback<HTMLElement>>(
    (node) => {
      setElement(node);
      if (!node) return;
      let invoker: HTMLElement | null = null;
      let revision = 0;
      let openingRequest: ReturnType<typeof setTimeout> | undefined;
      let applyFocus: (() => void) | undefined;
      let notify: (() => void) | undefined;
      const panel = { open: false, exiting: false, opening: "mount" as Opening };
      const unbindPanel = bindPanel(node, {
        size() {},
        isOpen: () => panel.open,
        isExiting: () => panel.exiting,
        isFindable: () => false,
        opening: () => panel.opening,
        reveal() {},
        trigger: () => invoker ?? undefined,
        subscribe(listener) {
          notify = listener;
          return () => {
            notify = undefined;
          };
        },
        settled() {},
        exited() {
          panel.exiting = false;
        },
      });
      const unbindMotion = bindPopoverMotion(node, {
        play(opening, event) {
          clearTimeout(openingRequest);
          const current = ++revision;
          if (opening && controlledClosed()) {
            event.preventDefault();
            // React can commit synchronously. Reopening must leave the browser's native show operation first.
            openingRequest = setTimeout(() => {
              if (node.isConnected && current === revision) requestOpening();
            }, 0);
            return;
          }
          applyFocus = undefined;
          if (opening) {
            invoker = event.source instanceof HTMLElement ? event.source : null;
            const focus = (): void => {
              if (!node.isConnected || current !== revision || !node.matches(":popover-open")) return;
              if (applyFocus !== focus) return;
              applyFocus = undefined;
              shown(node);
            };
            applyFocus = focus;
            queueMicrotask(focus);
            if (event.defaultPrevented) return;
            return animatePopup(node, opening);
          }
          hiding(node);
          const playback = animatePopup(node, opening);
          // Closing cannot be canceled. The binding moves focus from inside to the invoker before the browser
          // restores it, and keeps the exit attributes while the native display and overlay transitions run.
          Object.assign(panel, { open: false, exiting: true });
          notify?.();
          return playback;
        },
        onToggle(opening) {
          // A trusted invoker may run the microtask before the browser commits the top-layer change.
          applyFocus?.();
          if (opening && !panel.open) {
            Object.assign(panel, { open: true, exiting: false, opening: entering() ? "animate" : "mount" });
            notify?.();
          }
          didToggle(node, opening);
        },
      });
      return () => {
        revision += 1;
        clearTimeout(openingRequest);
        unbindMotion();
        unbindPanel();
      };
    },
    [animatePopup, controlledClosed, didToggle, entering, hiding, requestOpening, shown],
  );

  const synchronize = useEvent((target: HTMLElement | null) => {
    if (!target?.isConnected) return;
    const isOpen = target.matches(":popover-open");
    if (open && !isOpen) show(target);
    else if (!open && isOpen) target.hidePopover();
  });
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- native dismissal can change visibility without a React state change.
  useLayoutEffect(() => synchronize(element), [element, open, nativeRevision, synchronize]);

  return { open, animateEnter, setOpen, element, ref };
}
