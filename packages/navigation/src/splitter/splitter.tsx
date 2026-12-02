import { classes, useControllableState, useEvent } from "@nmnmcc/metro-core";
import { isRTL } from "@ui-sdk/core";
import { useEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, PointerEvent, ReactElement } from "react";

import { clampSplit, keySplit } from "./split.js";

export interface SplitterProps extends Omit<
  ComponentPropsWithRef<"hr">,
  "children" | "defaultValue" | "onChange" | "aria-valuenow" | "aria-orientation"
> {
  /** Names the splitter for assistive technology, for example "Resize Reading List". */
  label: string;
  /** The `id` of the primary pane, the one whose size the value gives. */
  controls: string;
  /** The primary pane's share of the space both panes share, in percent. */
  value?: number;
  /** Starting value when `value` is not set. */
  defaultValue?: number;
  /** Runs with the new value while the user drags, presses a key or collapses the pane. */
  onValueChange?: (value: number) => void;
  /** Smallest value: the primary pane's smallest size. */
  min?: number;
  /** Largest value. */
  max?: number;
  /** How far an arrow key moves the splitter. */
  step?: number;
  /** How far Shift and an arrow key move the splitter. */
  largeStep?: number;
  /** Value that Enter collapses the primary pane to. Enter again restores the earlier value. The default is `min`. */
  collapsedValue?: number;
  /**
   * Direction of the bar. `vertical` (the default) sits between panes side by side and moves with Left and Right.
   * `horizontal` sits between stacked panes and moves with Up and Down.
   */
  orientation?: "vertical" | "horizontal";
  /** Text that assistive technology reads for the value, such as "Reading List uses 40% of the width". */
  getValueText?: (value: number) => string;
  /** Keeps both panes at their sizes: the bar leaves the tab order and ignores drags and keys. */
  disabled?: boolean;
}

interface Drag {
  readonly handle: HTMLHRElement;
  readonly pointerId: number;
  readonly origin: number;
  readonly start: number;
  readonly size: number;
  readonly sign: 1 | -1;
}

function paneSpace(container: HTMLElement, vertical: boolean): number {
  const box = container.getBoundingClientRect();
  const screenSize = vertical ? box.width : box.height;
  const borderSize = vertical ? container.offsetWidth : container.offsetHeight;
  if (borderSize === 0) return 0;
  const clientSize = vertical ? container.clientWidth : container.clientHeight;
  const style = getComputedStyle(container);
  const padding = vertical
    ? Number(style.paddingLeft.slice(0, -2)) + Number(style.paddingRight.slice(0, -2))
    : Number(style.paddingTop.slice(0, -2)) + Number(style.paddingBottom.slice(0, -2));
  return ((clientSize - padding) / borderSize) * screenSize;
}

/**
 * A window splitter between two panes. Drag the bar, or focus it and use the arrow keys (Shift for larger steps),
 * Home for the primary pane's smallest size, End for its largest, and Enter to collapse it and bring it back. The
 * keys and the drag follow the bar on screen, so they mirror on their own in right-to-left layouts. The value is
 * the primary pane's share of the panes' shared container in percent; size the pane from it, for example with
 * `flex-basis`.
 */
export function Splitter({
  label,
  controls,
  value: valueProp,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 5,
  largeStep = 10,
  collapsedValue,
  orientation = "vertical",
  getValueText,
  disabled = false,
  className,
  tabIndex = 0,
  onKeyDown,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  ref,
  ...props
}: SplitterProps): ReactElement {
  const limits = { min, max: Math.max(min, max) };
  const [stored, setValue] = useControllableState({
    value: valueProp,
    defaultValue: clampSplit(defaultValue ?? (limits.min + limits.max) / 2, limits),
    onChange: onValueChange,
  });
  const drag = useRef<Drag | null>(null);
  const restore = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const vertical = orientation === "vertical";
  const value = clampSplit(stored, limits);
  const collapsed = clampSplit(collapsedValue ?? min, limits);

  const change = (next: number): void => {
    setValue(clampSplit(next, limits));
  };

  const endDrag = useEvent((pointerId: number): Drag | null => {
    const current = drag.current;
    if (current?.pointerId !== pointerId) return null;
    drag.current = null;
    setDragging(false);
    if (current.handle.hasPointerCapture(pointerId)) current.handle.releasePointerCapture(pointerId);
    return current;
  });

  const cancelDrag = (pointerId: number): void => {
    const current = endDrag(pointerId);
    if (current && !disabled) change(current.start);
  };

  useEffect(() => {
    if (disabled && drag.current) endDrag(drag.current.pointerId);
  }, [disabled, endDrag]);

  /** +1 when moving the bar right or down grows the primary pane, -1 when it shrinks it. */
  const growSign = (element: HTMLElement): 1 | -1 => {
    const pane = element.ownerDocument.getElementById(controls);
    if (pane) {
      const paneBox = pane.getBoundingClientRect();
      const barBox = element.getBoundingClientRect();
      const before = vertical
        ? paneBox.left + paneBox.width / 2 < barBox.left + barBox.width / 2
        : paneBox.top + paneBox.height / 2 < barBox.top + barBox.height / 2;
      return before ? 1 : -1;
    }
    return vertical && isRTL(element) ? -1 : 1;
  };

  const keyDown = (event: KeyboardEvent<HTMLHRElement>): void => {
    onKeyDown?.(event);
    if (disabled || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && drag.current) {
      event.preventDefault();
      cancelDrag(drag.current.pointerId);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      if (value === collapsed && restore.current !== null) {
        change(restore.current);
        restore.current = null;
      } else if (value !== collapsed) {
        restore.current = value;
        change(collapsed);
      }
      return;
    }
    const next = keySplit(event.key, value, {
      ...limits,
      step: event.shiftKey ? largeStep : step,
      orientation,
      sign: growSign(event.currentTarget),
    });
    if (next === null) return;
    event.preventDefault();
    if (next !== value) restore.current = null;
    change(next);
  };

  const pointerDown = (event: PointerEvent<HTMLHRElement>): void => {
    onPointerDown?.(event);
    if (disabled || event.defaultPrevented || drag.current || event.button !== 0 || !event.isPrimary) return;
    const element = event.currentTarget;
    const pane = element.ownerDocument.getElementById(controls);
    const container = (pane ?? element).parentElement;
    const size = container ? paneSpace(container, vertical) : 0;
    if (size <= 0) return;
    event.preventDefault();
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers cannot be captured; moves still arrive while the pointer stays over the bar.
    }
    element.focus({ preventScroll: true });
    drag.current = {
      handle: element,
      pointerId: event.pointerId,
      origin: vertical ? event.clientX : event.clientY,
      start: value,
      size,
      sign: growSign(element),
    };
    restore.current = null;
    setDragging(true);
  };

  const follow = (event: PointerEvent<HTMLHRElement>): void => {
    const current = drag.current;
    if (disabled || event.defaultPrevented || current?.pointerId !== event.pointerId) return;
    const moved = (vertical ? event.clientX : event.clientY) - current.origin;
    change(Math.round((current.start + (current.sign * moved * 100) / current.size) * 10) / 10);
  };

  return (
    <hr
      {...props}
      ref={ref}
      tabIndex={disabled ? -1 : tabIndex}
      aria-label={label}
      aria-controls={controls}
      aria-orientation={orientation}
      aria-valuemin={min}
      aria-valuemax={limits.max}
      aria-valuenow={value}
      aria-valuetext={getValueText?.(value)}
      aria-disabled={disabled || undefined}
      className={classes("metro-splitter", `metro-splitter--${orientation}`, className)}
      data-dragging={(!disabled && dragging) || undefined}
      data-disabled={disabled || undefined}
      onKeyDown={keyDown}
      onPointerDown={pointerDown}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        follow(event);
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        follow(event);
        endDrag(event.pointerId);
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        cancelDrag(event.pointerId);
      }}
      onLostPointerCapture={(event) => {
        onLostPointerCapture?.(event);
        cancelDrag(event.pointerId);
      }}
    />
  );
}
