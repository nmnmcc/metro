import {
  Icon,
  classes,
  composeHandlers,
  useControllableState,
  useEvent,
  useMetroDirection,
  useMetroPlatform,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import {
  createMotionController,
  curves,
  durations,
  groupMotion,
  reducedMotion,
  startMotion,
  useFadePresence,
} from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  FocusEvent,
  Key,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
} from "react";

import { settlePage } from "../gesture/gesture.js";
import { forwardScroll, isRtl, scrollToForward, viewportSize } from "../gesture/scroller.js";
import type { ScrollAxis } from "../gesture/scroller.js";
import { useDrag } from "../gesture/use-drag.js";
import { useScrollMotion } from "../gesture/use-scroll-motion.js";

export interface FlipViewProps<T> extends Omit<ComponentPropsWithRef<"div">, "children" | "defaultValue" | "onChange"> {
  /** The items to step through, one at a time. */
  items: readonly T[];
  /** Draws one item. Only items near the one in view are drawn. */
  renderItem: (item: T, index: number) => ReactNode;
  /** Stable key for an item (defaults to its index). */
  getKey?: (item: T, index: number) => Key;
  /** Name that assistive technology reads for the flip view. */
  label: string;
  /** Index of the item in view. */
  value?: number;
  /** Index shown first when `value` is not set. */
  defaultValue?: number;
  /** Runs with the new index after a swipe, a button, a key or the indicator changes the item. */
  onValueChange?: (index: number) => void;
  /** Axis the items move along. Horizontal views mirror for right-to-left writing. */
  orientation?: "horizontal" | "vertical";
  /** Items to preload on each side of the current one. Items passing through the viewport also render. */
  overscan?: number;
  /** Shows a context indicator: one mark per item, the current one filled. */
  indicator?: boolean;
  /**
   * How the Previous and Next buttons, the keyboard and the indicator change items. `fade` (desktop default): the
   * current item fades out and the next one enters with a short slide, as content replacing content. `slide`
   * (phone default): the items slide like a swipe. Touch always slides with the finger.
   */
  transition?: "fade" | "slide";
  /** Accessible position of an item: "2 of 5". */
  positionLabel?: (position: number, count: number) => string;
}

/** The Previous and Next buttons hide this long after the mouse last moved. */
const buttonTimeout = 3000;
/** Distance the next item travels as it enters (px). */
const enterOffset = 40;

interface NavigationRequest {
  readonly index: number;
  readonly kind: "fade" | "slide" | "native";
}

function itemKey(_item: unknown, index: number): number {
  return index;
}

function positionText(position: number, count: number): string {
  return `${position} of ${count}`;
}

/**
 * Show one item at a time. Touch follows the finger and each flick snaps one item. Moving the mouse shows the
 * available Previous and Next buttons. They hide when it rests. Use Left and Right (mirrored for right-to-left
 * writing), Up and Down in a vertical view, Page Up, Page Down, Home, or End. The first and last items are the
 * ends. Render only items near the current view.
 */
export function FlipView<T>({
  items,
  renderItem,
  getKey = itemKey,
  label,
  value,
  defaultValue = 0,
  onValueChange,
  orientation = "horizontal",
  overscan = 1,
  indicator = false,
  transition,
  positionLabel = positionText,
  className,
  dir,
  onPointerDown,
  onPointerMove,
  ...props
}: FlipViewProps<T>): ReactElement {
  const platform = useMetroPlatform();
  const providerDirection = useMetroDirection();
  const direction = dir ?? providerDirection;
  const mode = transition ?? (platform === "phone" ? "slide" : "fade");
  const count = items.length;
  const [current, setCurrent] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const index = Math.min(Math.max(0, current), Math.max(0, count - 1));
  const axis: ScrollAxis = orientation === "horizontal" ? "x" : "y";
  const scroller = useRef<HTMLElement>(null);
  const [size, setSize] = useState(0);
  const snapSize: MetroStyle | undefined = size > 0 ? { "--metro-flip-view-snap-size": `${size}px` } : undefined;
  const [buttons, setButtons] = useState(false);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [navigationRequest, setNavigationRequest] = useState<NavigationRequest | null>(null);
  const [visibleRange, setVisibleRange] = useState<readonly [number, number]>([index, index]);
  const consumed = useRef<NavigationRequest | null>(null);
  const shown = useRef(index);
  const geometry = useRef({ size, count, axis, mode, direction });
  const settling = useRef(false);
  const focusedItem = useRef<HTMLElement | null>(null);
  const { target: scrollTarget, cancel: cancelSlide, play: playSlide } = useScrollMotion(scroller, axis);
  const [fadeController] = useState(createMotionController);
  const hideTimer = useRef(0);
  const select = useEvent((next: number, kind: NavigationRequest["kind"]) => {
    setNavigationRequest({ index: next, kind });
    if (next !== index) setCurrent(next);
  });
  const announcePosition = useEvent(() => setAnnouncement(count > 0 ? positionLabel(index + 1, count) : ""));

  useLayoutEffect(() => {
    const element = scroller.current;
    const focus = focusedItem.current;
    if (!element || !focus) return;
    const { activeElement, body } = element.ownerDocument;
    if (
      (!focus.isConnected || focus.closest(".metro-flip-view-item[inert]")) &&
      (activeElement === focus || activeElement === body)
    ) {
      element.focus({ preventScroll: true });
    }
  });

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize(viewportSize(element, axis)));
    observer.observe(element);
    setSize(viewportSize(element, axis));
    return () => observer.disconnect();
  }, [axis]);

  useLayoutEffect(() => {
    // Hold the fade until the outgoing content has moved out of the viewport.
    if (leaving === null) fadeController.cancel();
  }, [leaving, fadeController]);

  // Bring the current item into view: after a resize, a value from outside, or a fade switch.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || size === 0 || size !== viewportSize(element, axis)) return;
    const previous = geometry.current;
    const layoutChanged =
      previous.size !== size ||
      previous.count !== count ||
      previous.axis !== axis ||
      previous.mode !== mode ||
      previous.direction !== direction;
    const from = shown.current;
    if (layoutChanged || (settling.current && from !== index)) {
      cancelSlide();
      settling.current = false;
      geometry.current = { size, count, axis, mode, direction };
    }
    const target = index * size;
    const request = navigationRequest === consumed.current ? null : navigationRequest;
    consumed.current = navigationRequest;
    shown.current = index;
    if (from !== index) announcePosition();
    // Even a controlled request the app declines must settle at the committed item.
    let kind: NavigationRequest["kind"] = "native";
    if (!layoutChanged) {
      if (request?.index === index) kind = request.kind;
      else if (!request && from !== index) kind = mode;
    }
    if (!settling.current) {
      const offset = forwardScroll(element, axis);
      if (kind === "slide" && Math.abs(offset - target) > 1) {
        playSlide(target);
      } else {
        cancelSlide();
        if (Math.abs(offset - target) > 1) scrollToForward(element, axis, target);
      }
    }
    if (kind !== "fade" || from === index || reducedMotion()) {
      fadeController.cancel();
      setLeaving(null);
      return;
    }
    // The outgoing item fades where it was while the new one enters against the reading direction.
    const step = index > from ? 1 : -1;
    const sign = axis === "x" && isRtl(element) ? -1 : 1;
    const incoming = element.querySelector<HTMLElement>(
      `:scope > [data-metro-slot="${index}"] > .metro-flip-view-content`,
    );
    const outgoing = element.querySelector<HTMLElement>(
      `:scope > [data-metro-slot="${from}"] > .metro-flip-view-content`,
    );
    const enter = axis === "x" ? `translateX(${step * enterOffset * sign}px)` : `translateY(${step * enterOffset}px)`;
    const animations: MotionPlayback[] = [];
    if (outgoing)
      animations.push(
        startMotion(
          outgoing,
          [
            { transform: "none", opacity: 1 },
            { transform: "none", opacity: 0 },
          ],
          { duration: durations.quick, easing: "linear", fill: "forwards" },
        ),
      );
    if (incoming)
      animations.push(
        startMotion(
          incoming,
          [
            { transform: enter, opacity: 0 },
            { transform: "none", opacity: 1 },
          ],
          { duration: durations.enter, easing: curves.decelerate },
        ),
      );
    setLeaving(from);
    fadeController.replace(groupMotion(animations), () => setLeaving(null));
  }, [
    index,
    size,
    count,
    axis,
    mode,
    direction,
    navigationRequest,
    cancelSlide,
    playSlide,
    fadeController,
    announcePosition,
  ]);

  useLayoutEffect(() => () => fadeController.cancel(), [fadeController]);

  // Native panning must show items as they pass through the viewport, including with zero preload.
  useEffect(() => {
    const element = scroller.current;
    if (!element || size === 0 || count === 0) return;
    const updateRange = (): void => {
      const position = Math.min(count - 1, Math.max(0, forwardScroll(element, axis) / size));
      const start = Math.floor(position);
      const end = Math.ceil(position);
      setVisibleRange((range) => (range[0] === start && range[1] === end ? range : [start, end]));
    };
    const scrollEnd = (): void => {
      if (settling.current || scrollTarget.current !== null || viewportSize(element, axis) !== size) return;
      const next = Math.min(count - 1, Math.max(0, Math.round(forwardScroll(element, axis) / size)));
      if (next !== shown.current) select(next, "native");
    };
    updateRange();
    element.addEventListener("scroll", updateRange, { passive: true });
    element.addEventListener("scrollend", scrollEnd);
    return () => {
      element.removeEventListener("scroll", updateRange);
      element.removeEventListener("scrollend", scrollEnd);
    };
  }, [size, axis, count, select, scrollTarget]);

  /** Moves to an item with the configured navigation transition. */
  const go = (target: number): void => {
    const next = Math.min(Math.max(0, target), count - 1);
    if (count === 0 || next === index) return;
    select(next, mode);
  };

  const dragStart = useRef(0);
  useDrag(scroller, {
    axis,
    disabled: count < 2,
    onStart: () => {
      const element = scroller.current;
      if (!element || size === 0) return false;
      cancelSlide(false);
      dragStart.current = forwardScroll(element, axis);
      element.dataset["metroSettling"] = "";
      settling.current = true;
      return true;
    },
    onMove: (delta) => {
      const element = scroller.current;
      if (!element || !settling.current) return;
      const forward = axis === "x" && !isRtl(element) ? -delta : axis === "x" ? delta : -delta;
      scrollToForward(element, axis, dragStart.current + forward);
    },
    onEnd: (delta, velocity) => {
      const element = scroller.current;
      if (!settling.current) return;
      settling.current = false;
      if (!element || size === 0) return;
      const flip = axis === "x" && isRtl(element) ? 1 : -1;
      const target = settlePage({
        index,
        count,
        offset: flip * delta,
        velocity: flip * velocity,
        size,
        loop: false,
      });
      select(target, "slide");
    },
  });

  const keyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== event.currentTarget) return;
    const rtl = isRtl(event.currentTarget);
    const keys: Record<string, number> =
      axis === "x"
        ? {
            [rtl ? "ArrowRight" : "ArrowLeft"]: index - 1,
            [rtl ? "ArrowLeft" : "ArrowRight"]: index + 1,
            PageUp: index - 1,
            PageDown: index + 1,
          }
        : { ArrowUp: index - 1, ArrowDown: index + 1, PageUp: index - 1, PageDown: index + 1 };
    keys["Home"] = 0;
    keys["End"] = count - 1;
    const target = Object.hasOwn(keys, event.key) ? keys[event.key] : undefined;
    if (target === undefined) return;
    event.preventDefault();
    go(target);
  };

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);
  const reveal = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === "touch") {
      setButtons(false);
      return;
    }
    setButtons(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setButtons(false), buttonTimeout);
  };

  const horizontal = axis === "x";
  const navigation = platform === "desktop" && count > 1;
  const click = (next: number): void => {
    scroller.current?.focus({ preventScroll: true });
    go(next);
  };
  const captureFocus = (event: FocusEvent<HTMLElement>): void => {
    const { target } = event;
    focusedItem.current = target.closest(".metro-flip-view-item") ? target : null;
  };
  const captureBlur = (event: FocusEvent<HTMLElement>): void => {
    // Keep the departing item long enough for the layout effect to restore its focus.
    if (!event.target.closest(".metro-flip-view-item[inert]")) focusedItem.current = null;
  };
  const previousButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const showPrevious = navigation && buttons && index > 0;
  const showNext = navigation && buttons && index < count - 1;
  const previousPresent = useFadePresence(previousButton, showPrevious);
  const nextPresent = useFadePresence(nextButton, showNext);

  return (
    <div
      {...props}
      className={classes("metro-flip-view", `metro-flip-view--${orientation}`, className)}
      dir={dir}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (navigation && !event.defaultPrevented) reveal(event);
      }}
      onPointerDown={
        navigation
          ? composeHandlers(onPointerDown, (event) => {
              if (event.pointerType === "touch") setButtons(false);
            })
          : onPointerDown
      }
    >
      <section
        ref={scroller}
        aria-label={label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the scroll area handles arrow-key interaction
        tabIndex={0}
        className="metro-flip-view-scroller"
        style={snapSize}
        onKeyDown={keyDown}
        onFocusCapture={captureFocus}
        onBlurCapture={captureBlur}
      >
        {items.map((item, itemIndex) => {
          const live =
            Math.abs(itemIndex - index) <= overscan ||
            itemIndex === leaving ||
            (itemIndex >= visibleRange[0] && itemIndex <= visibleRange[1]);
          const offset: MetroStyle | undefined =
            itemIndex === leaving
              ? { "--metro-flip-view-leaving-offset": `${(index - itemIndex) * size}px` }
              : undefined;
          return (
            <div
              key={getKey(item, itemIndex)}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a flip-view item is an ARIA slide group
              role="group"
              aria-label={positionLabel(itemIndex + 1, count)}
              inert={itemIndex !== index}
              data-metro-slot={itemIndex}
              data-metro-leaving={itemIndex === leaving ? "" : undefined}
              style={offset}
              className="metro-flip-view-item"
            >
              {live && (
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can scroll tall content
                <div className="metro-flip-view-content" tabIndex={0}>
                  {renderItem(item, itemIndex)}
                </div>
              )}
            </div>
          );
        })}
      </section>
      {navigation && (
        <>
          <button
            ref={previousButton}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="metro-flip-view-button metro-flip-view-button--previous"
            data-state={showPrevious ? "visible" : "hidden"}
            hidden={!previousPresent}
            inert={!showPrevious}
            onClick={() => click(index - 1)}
          >
            <Icon name={horizontal ? "previous" : "up"} />
          </button>
          <button
            ref={nextButton}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="metro-flip-view-button metro-flip-view-button--next"
            data-state={showNext ? "visible" : "hidden"}
            hidden={!nextPresent}
            inert={!showNext}
            onClick={() => click(index + 1)}
          >
            <Icon name={horizontal ? "next" : "down"} />
          </button>
        </>
      )}
      {indicator && count > 1 && (
        <div className="metro-flip-view-indicator" aria-hidden="true">
          {items.map((item, itemIndex) => (
            <button
              key={getKey(item, itemIndex)}
              type="button"
              tabIndex={-1}
              aria-label={positionLabel(itemIndex + 1, count)}
              className="metro-flip-view-mark"
              data-state={itemIndex === index ? "current" : undefined}
              onClick={() => click(itemIndex)}
            />
          ))}
        </div>
      )}
      <div className="metro-visually-hidden" aria-live="polite" aria-atomic="true">
        {count > 0 ? announcement : ""}
      </div>
    </div>
  );
}
