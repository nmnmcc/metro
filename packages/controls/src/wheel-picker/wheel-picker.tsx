import {
  classes,
  composeHandlers,
  mergeRefs,
  prefersReducedMotion,
  useControllableState,
  useEvent,
  useSize,
} from "@nmnmcc/metro-core";
import { animatePosition, createMotionController, startMotion, useOpenMotion } from "@nmnmcc/metro-motion";
import type {
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { TypeaheadState } from "../select/select-logic.js";
import { isPrintableKey, typeahead } from "../select/select-logic.js";
import {
  clampPosition,
  exponentialEaseInOut,
  flick,
  flickProgress,
  indexAt,
  positionFor,
  releaseVelocity,
  restingPosition,
  stepIndex,
  visibleSlots,
  wheelMetrics,
} from "./wheel-math.js";

export { numberRange } from "./wheel-math.js";

export interface WheelItemState {
  /** The item sits on the selection line and the wheel is at rest. */
  readonly selected: boolean;
  /** The wheel is expanded (neighbors visible). */
  readonly expanded: boolean;
}

export interface WheelPickerProps<T> extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "defaultValue" | "onChange" | "role"
> {
  /** The values on the wheel, in order. Use `numberRange` for numeric ranges. */
  items: readonly T[];
  value?: T | undefined;
  defaultValue?: T | undefined;
  onValueChange?: ((value: T) => void) | undefined;
  /** Text for an item: its accessible name and the key for type-to-find. The default is `String(item)`. */
  getLabel?: ((item: T) => string) | undefined;
  /** Identity of an item, when items are objects. The default is the label. */
  getKey?: ((item: T) => string | number) | undefined;
  /** Wrap around from the last item to the first (months, days, hours). Off for bounded values (years). */
  loop?: boolean | undefined;
  /** Cell content. The default is the label. */
  renderItem?: ((item: T, state: WheelItemState) => ReactNode) | undefined;
  /** Expanded wheels show their neighbors; collapsed wheels show only the selected cell. */
  expanded?: boolean | undefined;
  defaultExpanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  disabled?: boolean | undefined;
}

interface Gesture {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly startPosition: number;
  readonly cellPx: number;
  dragging: boolean;
  samples: { time: number; value: number }[];
}

function cellSize(element: HTMLElement): number {
  const value = getComputedStyle(element).getPropertyValue("--metro-wheel-picker-cell");
  const cell = Number(value.trim().replace(/px$/u, ""));
  return Number.isFinite(cell) && cell > 0 ? cell : wheelMetrics.itemSize;
}

/**
 * Metro phone wheel: a vertical column of square cells with the selected value on the center line, filled with the
 * accent color. Touching the wheel expands it to reveal its neighbors; it follows the finger, carries on with
 * inertia after a flick and settles exactly on a cell. Looping wheels wrap around without end; bounded wheels stop
 * at their first and last values.
 *
 * Keyboard: Up/Down move one value, Page Up/Page Down a page, Home/End to the first/last value, typing jumps to a
 * matching value, Enter/Space expand or collapse. Exposed as a single-select listbox whose active option is the
 * value on the center line.
 */
export function WheelPicker<T>({
  items,
  value,
  defaultValue,
  onValueChange,
  getLabel = String,
  getKey,
  loop: loopProp = true,
  renderItem,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  disabled = false,
  id,
  ref,
  className,
  style,
  onClick,
  onKeyDown,
  onFocus,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  ...props
}: WheelPickerProps<T>): ReactElement {
  const fallbackId = useId();
  const baseId = id ?? `metro-wheel-${fallbackId.replaceAll(/[^a-zA-Z0-9_-]/gu, "")}`;
  const count = items.length;
  const loop = loopProp && count > 1;
  const keyOf = (item: T): string | number => (getKey ? getKey(item) : getLabel(item));
  const [current, setCurrent] = useControllableState<T | undefined>({
    value,
    defaultValue: defaultValue ?? items[0],
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next);
    },
  });
  const [expanded, setExpanded] = useControllableState({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  });
  const currentKey = current === undefined ? undefined : keyOf(current);
  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => keyOf(item) === currentKey),
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const rootCallback = useMemo(() => mergeRefs(rootRef, ref), [ref]);
  useOpenMotion(rootRef, expanded, (element, opening) =>
    startMotion(
      element,
      [{ "--metro-wheel-neighbour-opacity": opening ? 0 : 1 }, { "--metro-wheel-neighbour-opacity": opening ? 1 : 0 }],
      { duration: wheelMetrics.fadeDuration },
    ),
  );
  const { height, width } = useSize(rootRef);
  const [position, setPosition] = useState(selectedIndex);
  const positionRef = useRef(selectedIndex);
  const targetRef = useRef(selectedIndex);
  const [motion] = useState(createMotionController);
  const [settling, setSettling] = useState(false);
  const gestureRef = useRef<Gesture | null>(null);
  const searchRef = useRef<TypeaheadState | null>(null);
  const wheelTimer = useRef<number | undefined>(undefined);
  const previousRef = useRef({ count, loop, expanded, selectedIndex });

  const place = (next: number): void => {
    positionRef.current = next;
    setPosition(next);
  };

  const cancelWheel = (): void => {
    clearTimeout(wheelTimer.current);
    wheelTimer.current = undefined;
  };

  const releasePointer = (): void => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    const element = rootRef.current;
    if (gesture && element?.hasPointerCapture(gesture.pointerId)) element.releasePointerCapture(gesture.pointerId);
  };

  const animateTo = (to: number, duration: number, ease: (progress: number) => number): void => {
    targetRef.current = to;
    const from = positionRef.current;
    if (duration <= 0 || prefersReducedMotion() || from === to) {
      motion.cancel();
      place(to);
      setSettling(false);
      return;
    }
    setSettling(true);
    motion.replace(animatePosition(from, to, place, duration, ease), () => setSettling(false));
  };

  const settleSelection = (duration = expanded ? wheelMetrics.snapDuration : 0): void => {
    const target = positionFor(selectedIndex, positionRef.current, count, loop);
    animateTo(target, duration, exponentialEaseInOut);
  };

  const toggleExpanded = (): void => {
    cancelWheel();
    releasePointer();
    setExpanded(!expanded);
    settleSelection(expanded ? 0 : wheelMetrics.snapDuration);
  };

  /** Selects `index` and glides the wheel onto it. */
  const select = useEvent((index: number) => {
    if (count === 0) return;
    cancelWheel();
    releasePointer();
    const target = positionFor(index, targetRef.current, count, loop);
    const item = items[index];
    if (item !== undefined && index !== selectedIndex) setCurrent(item);
    animateTo(target, wheelMetrics.snapDuration, exponentialEaseInOut);
  });

  useLayoutEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { count, loop, expanded, selectedIndex };
    if (previous.count !== count || previous.loop !== loop || disabled) {
      releasePointer();
      cancelWheel();
      if (targetRef.current !== selectedIndex || positionRef.current !== selectedIndex || settling) {
        animateTo(selectedIndex, 0, exponentialEaseInOut);
      }
      return;
    }
    const interacting = gestureRef.current !== null || wheelTimer.current !== undefined;
    if ((previous.expanded && !expanded) || (interacting && previous.selectedIndex !== selectedIndex)) {
      releasePointer();
      cancelWheel();
      settleSelection();
      return;
    }
    if (interacting) return;
    if (indexAt(targetRef.current, count, loop) !== selectedIndex || (!expanded && settling)) settleSelection();
  });

  useLayoutEffect(
    () => () => {
      motion.cancel();
      clearTimeout(wheelTimer.current);
    },
    [motion],
  );

  // Mouse wheel and touchpad: discrete notches step one value; continuous scrolling follows and then settles.
  const handleWheel = useEvent((event: WheelEvent) => {
    const root = rootRef.current;
    if (
      !root ||
      disabled ||
      count === 0 ||
      gestureRef.current ||
      event.ctrlKey ||
      event.deltaY === 0 ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY)
    )
      return;
    event.preventDefault();
    if (!expanded) setExpanded(true);
    const pixels =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? event.deltaY * 40
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? event.deltaY * height
          : event.deltaY;
    const notch =
      event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL || (Math.abs(pixels) >= 50 && Number.isInteger(pixels));
    if (notch) {
      select(stepIndex(indexAt(targetRef.current, count, loop), Math.sign(pixels), count, loop));
      return;
    }
    motion.cancel();
    setSettling(true);
    const next = clampPosition(positionRef.current + pixels / cellSize(root), count, loop);
    targetRef.current = next;
    place(next);
    cancelWheel();
    wheelTimer.current = window.setTimeout(() => select(indexAt(positionRef.current, count, loop)), 120);
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.addEventListener("wheel", handleWheel, { passive: false });
    return () => root.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  const handlePointerDown = useEvent((event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || count === 0 || gestureRef.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    // A new contact catches the moving wheel at its displayed position.
    cancelWheel();
    motion.cancel();
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPosition: positionRef.current,
      cellPx: cellSize(event.currentTarget),
      dragging: false,
      samples: [{ time: event.timeStamp, value: event.clientY }],
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers (assistive tools, tests) have nothing to capture; the gesture still works.
    }
  });

  const handlePointerMove = useEvent((event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    const threshold = (wheelMetrics.dragThreshold * gesture.cellPx) / wheelMetrics.itemSize;
    if (!gesture.dragging) {
      if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy)) {
        // A sideways pan belongs to the page (for example, a pivot); give the pointer back.
        releasePointer();
        settleSelection();
        return;
      }
      if (Math.abs(dy) <= threshold) return;
      gesture.dragging = true;
      setSettling(true);
      if (!expanded) setExpanded(true);
    }
    gesture.samples.push({ time: event.timeStamp, value: event.clientY });
    if (gesture.samples.length > 20) gesture.samples.shift();
    const next = clampPosition(gesture.startPosition - dy / gesture.cellPx, count, loop);
    targetRef.current = next;
    place(next);
  });

  const finishGesture = useEvent((event: ReactPointerEvent<HTMLDivElement>, canceled: boolean) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    releasePointer();
    if (canceled) {
      settleSelection();
      return;
    }
    if (gesture.dragging) {
      const velocityPx = releaseVelocity(gesture.samples, event.timeStamp);
      const inertia = flick((velocityPx * wheelMetrics.itemSize) / gesture.cellPx);
      const travel = -inertia.distance / wheelMetrics.itemSize;
      const from = positionRef.current;
      const target = restingPosition(from, travel, count, loop);
      const index = indexAt(target, count, loop);
      const item = items[index];
      if (item !== undefined && index !== selectedIndex) setCurrent(item);
      if (inertia.duration > 0 && travel !== 0) {
        // Inertia decays physically and comes to rest exactly on the nearest cell to its natural end point;
        // a flick cut short by the end of a bounded wheel takes proportionally less time.
        const ratio = Math.min(Math.abs(target - from) / Math.abs(travel), 1);
        const duration = inertia.duration * ratio;
        animateTo(target, duration, (progress) => flickProgress(progress, duration));
      } else {
        animateTo(target, wheelMetrics.snapDuration, exponentialEaseInOut);
      }
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX >= bounds.right ||
      event.clientY < bounds.top ||
      event.clientY >= bounds.bottom
    ) {
      settleSelection();
      return;
    }
    if (!expanded) {
      toggleExpanded();
      return;
    }
    const offset = (event.clientY - (bounds.top + bounds.height / 2)) / gesture.cellPx;
    if (Math.abs(offset) < 0.5) {
      toggleExpanded();
      return;
    }
    const slot = Math.round(positionRef.current + offset);
    if (!loop && (slot < 0 || slot >= count)) {
      settleSelection();
      return;
    }
    select(indexAt(slot, count, loop));
  });

  const handleClick = useEvent((event: MouseEvent<HTMLDivElement>) => {
    // Assistive technology can click an option without first sending pointer events.
    if (disabled || count === 0 || event.detail !== 0 || !(event.target instanceof Element)) return;
    const option = event.target.closest('[role="option"]');
    if (option?.parentElement === event.currentTarget) {
      const index = Number(option.getAttribute("aria-posinset")) - 1;
      if (index >= 0 && index < count && index !== selectedIndex) {
        if (!expanded) setExpanded(true);
        select(index);
        return;
      }
    }
    toggleExpanded();
  });

  const handleKeyDown = useEvent((event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || count === 0) return;
    const from = indexAt(targetRef.current, count, loop);
    let next = -1;
    switch (event.key) {
      case "ArrowUp":
        next = stepIndex(from, -1, count, loop);
        break;
      case "ArrowDown":
        next = stepIndex(from, 1, count, loop);
        break;
      case "PageUp":
      case "PageDown": {
        const pageSize = Math.max(1, Math.floor(height / cellSize(event.currentTarget)) - 1);
        next = stepIndex(from, event.key === "PageUp" ? -pageSize : pageSize, count, false);
        break;
      }
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        toggleExpanded();
        return;
      default:
        if (isPrintableKey(event)) {
          const result = typeahead(items.map(getLabel), event.key, from, searchRef.current, event.timeStamp);
          searchRef.current = result.state;
          next = result.index;
          if (next < 0) return;
        } else {
          return;
        }
    }
    event.preventDefault();
    if (!expanded) setExpanded(true);
    select(next);
  });

  const handleFocus = (event: FocusEvent<HTMLDivElement>): void => {
    // Keyboard focus reveals the neighbors; a tap expands through the pointer path instead.
    if (!disabled && event.target === event.currentTarget && !expanded && event.currentTarget.matches(":focus-visible"))
      setExpanded(true);
  };

  const radius = Math.ceil(height / 2 / (width || wheelMetrics.itemSize)) + 1;
  const slots = useMemo(
    () => visibleSlots(position, count, Math.max(radius, 2), loop),
    [position, count, radius, loop],
  );
  // One slot per item carries the option role: the occurrence nearest the selection line.
  const canonical = new Map<number, number>();
  for (const slot of slots) {
    const best = canonical.get(slot.index);
    const bestSlot = slots.find((candidate) => candidate.position === best);
    if (best === undefined || (bestSlot && Math.abs(slot.distance) < Math.abs(bestSlot.distance)))
      canonical.set(slot.index, slot.position);
  }
  const optionId = (index: number): string => `${baseId}-option-${index}`;
  const atRest = !settling;
  const selectedRendered = canonical.has(selectedIndex);
  const selectedItem = items[selectedIndex];

  return (
    <div
      {...props}
      ref={rootCallback}
      id={baseId}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native select cannot render the looping wheel
      role="listbox"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      aria-activedescendant={count > 0 ? optionId(selectedIndex) : undefined}
      data-expanded={expanded ? "" : undefined}
      data-settling={settling ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      className={classes("metro-wheel-picker", className)}
      style={style}
      onClick={composeHandlers(onClick, handleClick)}
      onKeyDown={composeHandlers(onKeyDown, handleKeyDown)}
      onFocus={composeHandlers(onFocus, handleFocus)}
      onPointerDown={composeHandlers(onPointerDown, handlePointerDown)}
      onPointerMove={composeHandlers(onPointerMove, handlePointerMove)}
      onPointerUp={composeHandlers(onPointerUp, (event) => finishGesture(event, false))}
      onPointerCancel={composeHandlers(onPointerCancel, (event) => finishGesture(event, true))}
      onLostPointerCapture={composeHandlers(onLostPointerCapture, (event) => finishGesture(event, true))}
    >
      {slots.map((slot) => {
        const item = items[slot.index];
        if (item === undefined) return null;
        const isCanonical = canonical.get(slot.index) === slot.position;
        const onLine = slot.index === selectedIndex && Math.abs(slot.distance) < 0.5;
        const visualSelected = onLine && atRest;
        const label = getLabel(item);
        return (
          <div
            key={slot.position}
            id={isCanonical ? optionId(slot.index) : undefined}
            role={isCanonical ? "option" : "presentation"}
            aria-hidden={isCanonical ? undefined : true}
            aria-selected={isCanonical ? slot.index === selectedIndex : undefined}
            aria-posinset={isCanonical ? slot.index + 1 : undefined}
            aria-setsize={isCanonical ? count : undefined}
            aria-label={isCanonical ? label : undefined}
            title={isCanonical ? label : undefined}
            data-selected={visualSelected ? "" : undefined}
            className="metro-wheel-picker-cell"
            style={{
              translate: `0 calc(${slot.distance} * var(--metro-wheel-picker-cell))`,
            }}
          >
            <div className="metro-wheel-picker-tile">
              {renderItem ? (
                renderItem(item, { selected: visualSelected, expanded })
              ) : (
                <span className="metro-wheel-picker-label" data-numeric={typeof item === "number" ? "" : undefined}>
                  {label}
                </span>
              )}
            </div>
          </div>
        );
      })}
      {!selectedRendered && selectedItem !== undefined && (
        <div
          id={optionId(selectedIndex)}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a virtualized listbox keeps its active option mounted
          role="option"
          aria-selected
          aria-posinset={selectedIndex + 1}
          aria-setsize={count}
          className="metro-visually-hidden"
        >
          {getLabel(selectedItem)}
        </div>
      )}
    </div>
  );
}
