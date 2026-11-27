import {
  classes,
  composeHandlers,
  mergeRefs,
  prefersReducedMotion,
  useControllableState,
  useEvent,
  useSize,
} from "@nmnmcc/metro-core";
import { animatePosition, startMotion, useOpenMotion } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import type {
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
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
  stepIndex,
  visibleSlots,
  wheelMetrics,
} from "./wheel-math.js";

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
  /** The values on the wheel, in order. Use {@link numberRange} for numeric ranges. */
  items: readonly T[];
  value?: T | undefined;
  defaultValue?: T | undefined;
  onValueChange?: ((value: T) => void) | undefined;
  /** Text for an item: its accessible name and the key for type-to-find. Defaults to `String(item)`. */
  getLabel?: ((item: T) => string) | undefined;
  /** Identity of an item, when items are objects. Defaults to the label. */
  getKey?: ((item: T) => string | number) | undefined;
  /** Wrap around from the last item to the first (months, days, hours). Off for bounded values (years). */
  loop?: boolean | undefined;
  /** Cell content. Defaults to the label. */
  renderItem?: ((item: T, state: WheelItemState) => ReactNode) | undefined;
  /** Expanded wheels show their neighbors; collapsed wheels show only the selected cell. */
  expanded?: boolean | undefined;
  defaultExpanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  disabled?: boolean | undefined;
}

/** Inclusive numeric range, e.g. `numberRange(1, 12)` for months or `numberRange(0, 55, 5)` for minutes. */
export function numberRange(from: number, to: number, step = 1): number[] {
  const size = Math.max(Math.abs(step), Number.EPSILON);
  const values: number[] = [];
  for (let value = from; value <= to; value += size) values.push(value);
  return values;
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

const defaultLabel = (item: unknown): string => String(item);

/**
 * Metro phone wheel: a vertical column of square cells with the selected value on the center line, filled
 * with the accent color. Touching the wheel expands it to reveal its neighbors; it follows the finger, carries
 * on with inertia after a flick and settles exactly on a cell. Looping wheels wrap around without end; bounded
 * wheels stop at their first and last values.
 *
 * Keyboard: Up/Down move one value, Page Up/Page Down a page, Home/End to the first/last value, typing jumps to
 * a matching value, Enter/Space expand or collapse. Exposed as a single-select listbox whose active option is
 * the value on the center line.
 */
export function WheelPicker<T>({
  items,
  value,
  defaultValue,
  onValueChange,
  getLabel = defaultLabel,
  getKey,
  loop = true,
  renderItem,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  disabled = false,
  id,
  ref,
  className,
  style,
  onKeyDown,
  onFocus,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  ...props
}: WheelPickerProps<T>): ReactElement {
  const fallbackId = useId();
  const baseId = id ?? `metro-wheel-${fallbackId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const count = items.length;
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
  useOpenMotion(rootRef, expanded, (element, opening) =>
    startMotion(
      element,
      [{ "--metro-wheel-neighbour-opacity": opening ? 0 : 1 }, { "--metro-wheel-neighbour-opacity": opening ? 1 : 0 }],
      { duration: 330 },
    ),
  );
  const { height } = useSize(rootRef);
  const [position, setPosition] = useState(selectedIndex);
  const positionRef = useRef(selectedIndex);
  const targetRef = useRef(selectedIndex);
  const tweenRef = useRef<MotionPlayback | null>(null);
  const [settling, setSettling] = useState(false);
  const gestureRef = useRef<Gesture | null>(null);
  const searchRef = useRef<TypeaheadState | null>(null);
  const wheelRef = useRef({ accumulated: 0, timer: 0 });
  const countRef = useRef(count);

  const place = (next: number): void => {
    positionRef.current = next;
    setPosition(next);
  };

  const stop = (): void => {
    tweenRef.current?.cancel();
    tweenRef.current = null;
  };

  const animateTo = (to: number, duration: number, ease: (progress: number) => number, onDone?: () => void): void => {
    stop();
    targetRef.current = to;
    const from = positionRef.current;
    if (duration <= 0 || prefersReducedMotion() || from === to) {
      place(to);
      setSettling(false);
      onDone?.();
      return;
    }
    const tween = animatePosition(from, to, place, duration, ease);
    tweenRef.current = tween;
    void (async () => {
      if (!(await tween.finished) || tweenRef.current !== tween) return;
      tweenRef.current = null;
      setSettling(false);
      onDone?.();
    })();
  };

  const snapEase = (progress: number): number => exponentialEaseInOut(progress);

  /** Selects `index` and glides the wheel onto it. */
  const select = useEvent((index: number, duration: number = wheelMetrics.snapDuration) => {
    if (count === 0) return;
    const target = positionFor(index, targetRef.current, count, loop);
    const item = items[index];
    if (item !== undefined && index !== selectedIndex) setCurrent(item);
    animateTo(target, duration, snapEase);
  });

  // Follow value changes made elsewhere (another wheel, the parent) by gliding to the new value.
  // biome-ignore lint/correctness/useExhaustiveDependencies: animateTo, place and stop only touch refs and state setters.
  useLayoutEffect(() => {
    if (countRef.current !== count) {
      countRef.current = count;
      stop();
      targetRef.current = selectedIndex;
      place(selectedIndex);
      return;
    }
    if (gestureRef.current?.dragging) return;
    if (indexAt(targetRef.current, count, loop) === selectedIndex) return;
    animateTo(positionFor(selectedIndex, targetRef.current, count, loop), wheelMetrics.snapDuration, snapEase);
  }, [selectedIndex, count, loop]);

  useEffect(
    () => () => {
      tweenRef.current?.cancel();
      clearTimeout(wheelRef.current.timer);
    },
    [],
  );

  const cellPx = (): number => {
    const root = rootRef.current;
    if (!root) return wheelMetrics.itemSize;
    const cell = Number.parseFloat(getComputedStyle(root).getPropertyValue("--metro-wheel-picker-cell"));
    return Number.isFinite(cell) && cell > 0 ? cell : wheelMetrics.itemSize;
  };

  // Mouse wheel and touchpad: discrete notches step one value; continuous scrolling follows and then settles.
  const handleWheel = useEvent((event: WheelEvent) => {
    if (disabled || count === 0 || event.ctrlKey) return;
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
    stop();
    setSettling(true);
    const next = clampPosition(positionRef.current + pixels / cellPx(), count, loop);
    targetRef.current = next;
    place(next);
    clearTimeout(wheelRef.current.timer);
    wheelRef.current.timer = window.setTimeout(() => select(indexAt(positionRef.current, count, loop)), 120);
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.addEventListener("wheel", handleWheel, { passive: false });
    return () => root.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (disabled || count === 0 || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (tweenRef.current) {
      // Catch a moving wheel: it stops under the finger.
      stop();
      targetRef.current = positionRef.current;
    }
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPosition: positionRef.current,
      cellPx: cellPx(),
      dragging: false,
      samples: [{ time: event.timeStamp, value: event.clientY }],
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers (assistive tools, tests) have nothing to capture; the gesture still works.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    const threshold = (wheelMetrics.dragThreshold * gesture.cellPx) / wheelMetrics.itemSize;
    if (!gesture.dragging) {
      if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy)) {
        // A sideways pan belongs to the page (e.g. a pivot); give the pointer back.
        gestureRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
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
  };

  const finishGesture = (event: ReactPointerEvent<HTMLDivElement>, canceled: boolean): void => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    if (gesture.dragging) {
      const velocityPx = canceled ? 0 : releaseVelocity(gesture.samples);
      const inertia = flick((velocityPx * wheelMetrics.itemSize) / gesture.cellPx);
      const travel = -inertia.distance / wheelMetrics.itemSize;
      const from = positionRef.current;
      const target = clampPosition(Math.round(from + travel), count, loop);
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
        animateTo(target, wheelMetrics.snapDuration, snapEase);
      }
      return;
    }
    if (canceled) return;
    // A tap: the first tap expands; then a tap on a neighbor selects it and a tap on the selection collapses.
    if (!expanded) {
      setExpanded(true);
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    const bounds = root.getBoundingClientRect();
    const offset = Math.round((event.clientY - (bounds.top + bounds.height / 2)) / gesture.cellPx);
    if (offset === 0) {
      setExpanded(false);
      return;
    }
    const slot = Math.round(positionRef.current) + offset;
    if (!loop && (slot < 0 || slot >= count)) return;
    select(indexAt(slot, count, loop));
  };

  const pageSize = Math.max(1, Math.floor(height / Math.max(cellPx(), 1)) - 1);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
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
        next = Math.max(from - pageSize, 0);
        break;
      case "PageDown":
        next = Math.min(from + pageSize, count - 1);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        setExpanded(!expanded);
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
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>): void => {
    // Keyboard focus reveals the neighbors; a tap expands through the pointer path instead.
    if (!disabled && event.target === event.currentTarget && !expanded && event.currentTarget.matches(":focus-visible"))
      setExpanded(true);
  };

  const radius = Math.ceil(height / 2 / Math.max(cellPx(), 1)) + 1;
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
      ref={mergeRefs(rootRef, ref)}
      id={baseId}
      role="listbox"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      aria-activedescendant={count > 0 ? optionId(selectedIndex) : undefined}
      data-expanded={expanded ? "" : undefined}
      data-settling={settling ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      className={classes("metro-wheel-picker", className)}
      style={style}
      onKeyDown={composeHandlers(onKeyDown, handleKeyDown)}
      onFocus={composeHandlers(onFocus, handleFocus)}
      onPointerDown={composeHandlers(onPointerDown, handlePointerDown)}
      onPointerMove={composeHandlers(onPointerMove, handlePointerMove)}
      onPointerUp={composeHandlers(onPointerUp, (event) => finishGesture(event, false))}
      onPointerCancel={composeHandlers(onPointerCancel, (event) => finishGesture(event, true))}
    >
      {slots.map((slot) => {
        const item = items[slot.index];
        if (item === undefined) return null;
        const isCanonical = canonical.get(slot.index) === slot.position;
        const onLine = slot.index === selectedIndex && Math.abs(slot.distance) < 0.5;
        const visualSelected = onLine && atRest;
        return (
          <div
            key={slot.position}
            id={isCanonical ? optionId(slot.index) : undefined}
            role={isCanonical ? "option" : "presentation"}
            aria-hidden={isCanonical ? undefined : true}
            aria-selected={isCanonical ? slot.index === selectedIndex : undefined}
            aria-posinset={isCanonical ? slot.index + 1 : undefined}
            aria-setsize={isCanonical ? count : undefined}
            aria-label={isCanonical ? getLabel(item) : undefined}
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
                <span className="metro-wheel-picker-label">{getLabel(item)}</span>
              )}
            </div>
          </div>
        );
      })}
      {!selectedRendered && selectedItem !== undefined && (
        <div
          id={optionId(selectedIndex)}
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
