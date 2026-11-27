import { MetroPortal, classes, mergeRefs, useEvent, useMetroPlatform, usePressAndHold } from "@nmnmcc/metro-core";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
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
import { LightSurface } from "../shared/theme-scope.js";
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
  /** Renders the described element. Spread the props on it. */
  trigger: (props: TooltipTriggerProps) => ReactNode;
  /** Side of the trigger the tooltip prefers. Defaults to `top`; flips when there is no room. */
  placement?: Placement | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Delay before the tooltip shows on hover, keyboard focus or press-and-hold. Defaults to 400 ms. */
  delay?: number | undefined;
  disabled?: boolean | undefined;
}

/** Pointer leaving the trigger hides the tooltip after this grace period, so it can be hovered (WCAG 1.4.13). */
const hideGrace = 100;

/**
 * Metro tooltip: a small hint with square corners and a 2px border that names or explains a control. It shows after
 * 400 ms of hover, on keyboard focus, or while a finger presses and holds the control (raised clear of the finger), and
 * hides when the pointer leaves, focus moves, the finger lifts or Esc is pressed. It never takes focus.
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
  ...props
}: TooltipProps): ReactElement {
  const reactId = useId();
  const platform = useMetroPlatform();
  const tooltipId = id ?? domId(reactId, "tooltip");
  const anchor = anchorName(reactId);
  const [input, setInput] = useState<TooltipInput>("mouse");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touchOpen = useRef(false);
  const popover = usePopoverState({ open, defaultOpen, onOpenChange });
  const { setOpen } = popover;

  const fixPopoverMode = useCallback((node: HTMLElement | null) => {
    if (node && node.popover !== "hint") node.popover = "manual";
  }, []);
  const mergedRef = useMemo(() => mergeRefs(ref, popover.ref, fixPopoverMode), [ref, popover.ref, fixPopoverMode]);

  const clear = useEvent((): void => clearTimeout(timer.current));
  const show = useEvent((via: TooltipInput): void => {
    clear();
    if (disabled) return;
    setInput(via);
    timer.current = setTimeout(() => setOpen(true), delay);
  });
  const hide = useEvent((wait: number): void => {
    clear();
    touchOpen.current = false;
    if (wait === 0) setOpen(false);
    else timer.current = setTimeout(() => setOpen(false), wait);
  });
  useEffect(() => clear, [clear]);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled, setOpen]);

  const hold = usePressAndHold({
    disabled,
    delay,
    onHold: () => {
      touchOpen.current = true;
      setInput("touch");
      setOpen(true);
    },
  });
  const releaseTouch = useEvent((): void => {
    if (touchOpen.current) hide(0);
  });
  const blockTouchMenu = useEvent((event: { preventDefault: () => void }): void => {
    if (touchOpen.current) event.preventDefault();
  });
  const escape = useEvent((event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== "Escape" || !popover.open) return;
    event.preventDefault();
    hide(0);
  });

  return (
    <>
      {trigger({
        "aria-describedby": tooltipId,
        style: { anchorName: anchor },
        onPointerEnter: (event) => {
          if (event.pointerType !== "touch") show("mouse");
        },
        onPointerLeave: (event) => {
          hold.onPointerLeave();
          if (event.pointerType !== "touch") hide(hideGrace);
        },
        onPointerDown: (event) => {
          hold.onPointerDown(event);
          if (event.pointerType !== "touch" && event.pointerType !== "pen") hide(0);
        },
        onPointerMove: hold.onPointerMove,
        onPointerUp: () => {
          hold.onPointerUp();
          releaseTouch();
        },
        onPointerCancel: () => {
          hold.onPointerCancel();
          releaseTouch();
        },
        onFocus: (event) => {
          if (event.currentTarget.matches(":focus-visible")) show("keyboard");
        },
        onBlur: () => hide(0),
        onKeyDown: escape,
        onClickCapture: hold.onClickCapture,
        onContextMenu: blockTouchMenu,
      })}
      <MetroPortal>
        <LightSurface enabled={platform === "desktop"}>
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
            onPointerEnter={clear}
            onPointerLeave={() => hide(hideGrace)}
          >
            {content}
          </div>
        </LightSurface>
      </MetroPortal>
    </>
  );
}
