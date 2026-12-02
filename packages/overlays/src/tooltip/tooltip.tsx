import {
  MetroPortal,
  classes,
  composeHandlers,
  mergeRefs,
  useEvent,
  useMetroPlatform,
  usePressAndHold,
} from "@nmnmcc/metro-core";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  CSSProperties,
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
} from "react";

import { anchorName, domId } from "../shared/dom.js";
import type { Placement } from "../shared/placement.js";
import { renderTrigger } from "../shared/trigger.js";
import type { OverlayTrigger } from "../shared/trigger.js";
import { usePopoverState } from "../shared/use-popover.js";

/** How the tooltip was asked for; it sets the gap to the trigger so a finger never covers the text. */
export type TooltipInput = "keyboard" | "mouse" | "touch";

/** Props the trigger receives. Spread them on the element the tooltip describes. */
export interface TooltipTriggerProps {
  readonly "aria-describedby": string;
  readonly style: CSSProperties;
  readonly onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  readonly onFocus: (event: FocusEvent<HTMLElement>) => void;
  readonly onBlur: (event: FocusEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  readonly onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => void;
  readonly onContextMenu: (event: { preventDefault: () => void }) => void;
}

export interface TooltipProps extends Omit<ComponentPropsWithRef<"div">, "children" | "content" | "popover" | "role"> {
  /** The hint text. Keep it short; it describes the trigger and never holds the only copy of information. */
  content: ReactNode;
  /** The described element, which receives the trigger props, or a function that renders it from them. */
  trigger: OverlayTrigger<TooltipTriggerProps>;
  /** Side of the trigger the tooltip prefers. The default is `top`; flips when there is no room. */
  placement?: Placement | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Delay before the tooltip shows on hover, keyboard focus or press-and-hold. The default is 400 ms. */
  delay?: number | undefined;
  disabled?: boolean | undefined;
}

/** Wait 100 ms after the pointer leaves the trigger so it can reach the tooltip before it closes. */
const hideGrace = 100;

/**
 * Metro tooltip: a small hint with square corners and a 2 px border that names or explains a control. It shows
 * after 400 ms on hover, keyboard focus, or press-and-hold. It stays while the trigger has keyboard focus or the
 * pointer is over the trigger or hint. Esc dismisses it, and lifting the finger dismisses a hold. It never takes
 * focus.
 */
export function Tooltip({
  content,
  trigger,
  placement = "top",
  open,
  defaultOpen,
  onOpenChange,
  delay = 400,
  disabled = false,
  id,
  ref,
  className,
  style,
  onPointerEnter,
  onPointerLeave,
  ...props
}: TooltipProps): ReactElement {
  const reactId = useId();
  const platform = useMetroPlatform();
  const tooltipId = id ?? domId(reactId, "tooltip");
  const anchor = anchorName(reactId);
  const [input, setInput] = useState<TooltipInput>("mouse");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const opening = useRef<AbortController | null>(null);
  const triggerHovered = useRef(false);
  const tooltipHovered = useRef(false);
  const focused = useRef(false);
  const touchPointer = useRef<number | null>(null);
  const popover = usePopoverState({
    open,
    defaultOpen,
    onOpenChange,
    onBeforeHide: () => {
      tooltipHovered.current = false;
      touchPointer.current = null;
    },
  });
  const { setOpen } = popover;

  const fixPopoverMode = useCallback((node: HTMLElement | null) => {
    if (node && node.popover !== "hint") node.popover = "manual";
  }, []);
  const mergedRef = useMemo(() => mergeRefs(ref, popover.ref, fixPopoverMode), [ref, popover.ref, fixPopoverMode]);

  const visible = useEvent(() => popover.element?.matches(":popover-open") ?? popover.open);
  const clear = useEvent((): void => {
    clearTimeout(timer.current);
    opening.current?.abort();
    opening.current = null;
  });
  const show = useEvent((via: TooltipInput, document: Document): void => {
    if (disabled || opening.current) return;
    clear();
    if (visible()) return;
    setInput(via);
    const controller = new AbortController();
    opening.current = controller;
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") clear();
      },
      { capture: true, signal: controller.signal },
    );
    timer.current = setTimeout(() => {
      clear();
      setOpen(true);
    }, delay);
  });
  const hide = useEvent((wait: number): void => {
    clear();
    touchPointer.current = null;
    if (wait === 0) setOpen(false);
    else timer.current = setTimeout(() => setOpen(false), wait);
  });
  const hideIfIdle = useEvent((wait: number): void => {
    if (!triggerHovered.current && !tooltipHovered.current && !focused.current && touchPointer.current === null)
      hide(wait);
  });
  const enterHint = useEvent((event: PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === "touch") return;
    tooltipHovered.current = true;
    clear();
  });
  const leaveHint = useEvent((event: PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === "touch") return;
    tooltipHovered.current = false;
    hideIfIdle(hideGrace);
  });
  useLayoutEffect(() => {
    if (disabled) hide(0);
    return clear;
  }, [clear, disabled, hide]);

  const hold = usePressAndHold({
    disabled,
    delay,
    onHold: ({ pointerId }) => {
      clear();
      touchPointer.current = pointerId;
      setInput("touch");
      setOpen(true);
    },
  });
  const releaseTouch = useEvent((event: PointerEvent<HTMLElement>): void => {
    if (touchPointer.current === event.pointerId) hide(0);
  });
  const enterTrigger = useEvent((event: PointerEvent<HTMLElement>): void => {
    if (event.pointerType === "touch") return;
    triggerHovered.current = true;
    show("mouse", event.currentTarget.ownerDocument);
  });
  const pressTrigger = useEvent((event: PointerEvent<HTMLElement>): void => {
    if (touchPointer.current !== null && touchPointer.current !== event.pointerId) return;
    if (event.isPrimary || event.pointerType === "mouse") hide(0);
    hold.onPointerDown(event);
  });
  const leaveTrigger = useEvent((event: PointerEvent<HTMLElement>): void => {
    hold.onPointerLeave(event);
    if (event.pointerType === "touch") return;
    triggerHovered.current = false;
    hideIfIdle(hideGrace);
  });
  const focusTrigger = useEvent((event: FocusEvent<HTMLElement>): void => {
    if (!event.currentTarget.matches(":focus-visible")) return;
    focused.current = true;
    show("keyboard", event.currentTarget.ownerDocument);
  });
  const blurTrigger = useEvent((): void => {
    focused.current = false;
    hideIfIdle(0);
  });
  const blockTouchMenu = useEvent((event: { preventDefault: () => void }): void => {
    if (touchPointer.current !== null) event.preventDefault();
  });
  const escape = useEvent((event: KeyboardEvent<HTMLElement> | globalThis.KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    hold.onPointerLeave();
    if (!visible()) return;
    event.preventDefault();
    event.stopPropagation();
    hide(0);
  });
  useLayoutEffect(() => {
    const element = popover.element;
    if (!popover.open || !element) return;
    const owner = element.ownerDocument;
    // A containing flyout or menu can handle Escape before the browser dismisses a hovered hint.
    owner.addEventListener("keydown", escape, true);
    return () => owner.removeEventListener("keydown", escape, true);
  }, [escape, popover.element, popover.open]);

  return (
    <>
      {renderTrigger(trigger, {
        "aria-describedby": tooltipId,
        style: { anchorName: anchor },
        onPointerEnter: enterTrigger,
        onPointerLeave: leaveTrigger,
        onPointerDown: pressTrigger,
        onPointerMove: hold.onPointerMove,
        onPointerUp: (event) => {
          hold.onPointerUp(event);
          releaseTouch(event);
        },
        onPointerCancel: (event) => {
          hold.onPointerCancel(event);
          releaseTouch(event);
        },
        onFocus: focusTrigger,
        onBlur: blurTrigger,
        onKeyDown: escape,
        onClickCapture: hold.onClickCapture,
        onContextMenu: blockTouchMenu,
      })}
      <MetroPortal>
        <div
          {...props}
          ref={mergedRef}
          id={tooltipId}
          role="tooltip"
          popover="hint"
          data-placement={placement}
          data-input={input}
          data-platform={platform}
          className={classes("metro-popup", "metro-tooltip", className)}
          style={{ positionAnchor: anchor, ...style }}
          onPointerEnter={composeHandlers(onPointerEnter, enterHint)}
          onPointerLeave={composeHandlers(onPointerLeave, leaveHint)}
        >
          {content}
        </div>
      </MetroPortal>
    </>
  );
}
