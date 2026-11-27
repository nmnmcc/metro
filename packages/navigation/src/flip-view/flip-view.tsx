import { Icon, classes, useControllableState, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { curves, durations, reducedMotion, startMotion, useFadePresence } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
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
  renderItem: (item: T, index: number) => ReactNode;
  /** Stable key for an item (defaults to its index). */
  getKey?: (item: T, index: number) => Key;
  /** Accessible name of the flip view. */
  label: string;
  /** Index of the item in view. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (index: number) => void;
  orientation?: "horizontal" | "vertical";
  /** Items rendered on each side of the current one; items further away are not rendered. */
  overscan?: number;
  /** Shows a context indicator: one mark per item, the current one filled. */
  indicator?: boolean;
  /**
   * How the previous/next buttons, the keyboard and the indicator change items. `fade` (desktop default): the
   * current item fades out and the next one enters with a short slide, as content replacing content. `slide`
   * (phone default): the items slide like a swipe. Touch always slides with the finger.
   */
  transition?: "fade" | "slide";
  /** Accessible position of an item: "2 of 5". */
  positionLabel?: (position: number, count: number) => string;
}

/** The previous/next buttons hide this long after the mouse last moved. */
const buttonTimeout = 3000;
/** Distance the next item travels as it enters (px). */
const enterOffset = 40;

/**
 * Metro flip view: one item of a collection at a time (METRO.md §6.1 "step through single items"). Touch swipes
 * follow the finger and snap to one item per flick; the mouse shows previous/next buttons at the edges while it
 * moves (hidden on the first and last item and after the mouse rests); the keyboard steps with Left/Right
 * (mirrored for right-to-left) or Up/Down when vertical, Page Up/Page Down, Home and End. It does not wrap.
 * Only the current item and its neighbors are rendered.
 */
export function FlipView<T>({
  items,
  renderItem,
  getKey = (_item, index) => index,
  label,
  value,
  defaultValue = 0,
  onValueChange,
  orientation = "horizontal",
  overscan = 1,
  indicator = false,
  transition,
  positionLabel = (position, count) => `${position} of ${count}`,
  className,
  ...props
}: FlipViewProps<T>): ReactElement {
  const platform = useMetroPlatform();
  const mode = transition ?? (platform === "phone" ? "slide" : "fade");
  const count = items.length;
  const [current, setCurrent] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const index = Math.min(Math.max(0, current), Math.max(0, count - 1));
  const axis: ScrollAxis = orientation === "horizontal" ? "x" : "y";
  const scroller = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  const [buttons, setButtons] = useState(false);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const shown = useRef(index);
  const settling = useRef(false);
  const { target: scrollTarget, cancel: cancelSlide, play: playSlide } = useScrollMotion(scroller, axis);
  const fade = useRef<number | null>(null);
  const fadePlayback = useRef<MotionPlayback[]>([]);
  const hideTimer = useRef(0);
  const latest = useRef(index);
  useLayoutEffect(() => {
    latest.current = index;
  }, [index]);

  const select = useEvent((next: number) => {
    shown.current = next;
    if (next !== latest.current) {
      setAnnouncement(positionLabel(next + 1, count));
      setCurrent(next);
    }
  });
  const finishSlide = useEvent((_element: HTMLElement, position: number): void => {
    if (count > 0 && size > 0) select(Math.min(count - 1, Math.max(0, Math.round(position / size))));
  });
  const navigationIndex = (): number =>
    scrollTarget.current !== null && size > 0 ? Math.round(scrollTarget.current / size) : index;

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize(viewportSize(element, axis)));
    observer.observe(element);
    setSize(viewportSize(element, axis));
    return () => observer.disconnect();
  }, [axis]);

  useLayoutEffect(
    () => () => {
      cancelSlide();
      settling.current = false;
    },
    [cancelSlide, size, count, mode],
  );

  // Bring the current item into view: after a resize, a value from outside, or a fade switch.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || size === 0) return;
    const target = index * size;
    const from = fade.current;
    fade.current = null;
    if (!settling.current && Math.abs(forwardScroll(element, axis) - target) > 1) {
      const smooth = from === null && shown.current !== index && mode === "slide";
      if (smooth) playSlide(target, finishSlide);
      else if (scrollTarget.current === null) scrollToForward(element, axis, target);
    }
    shown.current = index;
    if (from === null || from === index || reducedMotion()) {
      for (const playback of fadePlayback.current) playback.cancel();
      fadePlayback.current = [];
      setLeaving(null);
      return;
    }
    // The outgoing item fades where it was while the new one enters against the reading direction.
    const direction = index > from ? 1 : -1;
    const sign = axis === "x" && isRtl(element) ? -1 : 1;
    const incoming = element.querySelector<HTMLElement>(`[data-metro-slot="${index}"]`);
    const outgoing = element.querySelector<HTMLElement>(`[data-metro-slot="${from}"]`);
    const along = (px: number): string => (axis === "x" ? `${px * sign}px 0` : `0 ${px}px`);
    const back = (index - from) * size;
    const animations: MotionPlayback[] = [];
    if (outgoing)
      animations.push(
        startMotion(
          outgoing,
          [
            { translate: along(back), opacity: 1 },
            { translate: along(back), opacity: 0 },
          ],
          { duration: durations.quick, easing: "linear", fill: "forwards" },
        ),
      );
    if (incoming)
      animations.push(
        startMotion(
          incoming,
          [
            { translate: along(direction * enterOffset), opacity: 0 },
            { translate: "0 0", opacity: 1 },
          ],
          { duration: durations.enter, easing: curves.decelerate },
        ),
      );
    setLeaving(from);
    for (const playback of fadePlayback.current) playback.cancel();
    fadePlayback.current = animations;
    void (async () => {
      await Promise.all(animations.map((animation) => animation.finished));
      if (fadePlayback.current !== animations) return;
      for (const animation of animations) animation.cancel();
      fadePlayback.current = [];
      setLeaving(null);
    })();
  }, [index, size, axis, mode, playSlide, scrollTarget, finishSlide]);

  useLayoutEffect(
    () => () => {
      for (const playback of fadePlayback.current) playback.cancel();
      fadePlayback.current = [];
    },
    [],
  );

  // Selection follows the snap target (touch, wheel and smooth slides).
  useEffect(() => {
    const element = scroller.current;
    if (!element || size === 0) return;
    const position = (): number => Math.min(count - 1, Math.max(0, Math.round(forwardScroll(element, axis) / size)));
    // The snap target is read from the resting position, so events from before the first layout are harmless.
    const snapChange = (): void => {
      if (!settling.current && scrollTarget.current === null && fade.current === null) select(position());
    };
    const scrollEnd = (): void => {
      if (!settling.current && scrollTarget.current === null && fade.current === null) select(position());
    };
    element.addEventListener("scrollsnapchange", snapChange);
    element.addEventListener("scrollend", scrollEnd);
    return () => {
      element.removeEventListener("scrollsnapchange", snapChange);
      element.removeEventListener("scrollend", scrollEnd);
    };
  }, [size, axis, count, select, scrollTarget]);

  /** Moves to an item with the configured navigation transition. */
  const go = (target: number): void => {
    const next = Math.min(Math.max(0, target), count - 1);
    const element = scroller.current;
    const base = navigationIndex();
    if (next === base || !element) return;
    if (mode === "slide" && Math.abs(next - base) === 1) {
      playSlide(next * size, finishSlide);
      return;
    }
    cancelSlide();
    fade.current = index;
    select(next);
  };

  const dragStart = useRef(0);
  useDrag(scroller, {
    axis,
    disabled: count < 2,
    onStart: () => {
      const element = scroller.current;
      if (!element) return false;
      cancelSlide(false);
      dragStart.current = forwardScroll(element, axis);
      element.dataset["metroSettling"] = "";
      settling.current = true;
      return true;
    },
    onMove: (delta) => {
      const element = scroller.current;
      if (!element) return;
      const forward = axis === "x" && !isRtl(element) ? -delta : axis === "x" ? delta : -delta;
      scrollToForward(element, axis, dragStart.current + forward);
    },
    onEnd: (delta, velocity) => {
      const element = scroller.current;
      settling.current = false;
      if (!element || size === 0) return;
      const flip = axis === "x" && isRtl(element) ? 1 : -1;
      const target = settlePage({
        index: latest.current,
        count,
        offset: flip * delta,
        velocity: flip * velocity,
        size,
        loop: false,
      });
      playSlide(target * size, finishSlide);
    },
  });

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== event.currentTarget) return;
    const rtl = isRtl(event.currentTarget);
    const base = navigationIndex();
    const keys: Record<string, number> =
      axis === "x"
        ? {
            [rtl ? "ArrowRight" : "ArrowLeft"]: base - 1,
            [rtl ? "ArrowLeft" : "ArrowRight"]: base + 1,
            PageUp: base - 1,
            PageDown: base + 1,
          }
        : { ArrowUp: base - 1, ArrowDown: base + 1, PageUp: base - 1, PageDown: base + 1 };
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
      onPointerMove={navigation ? reveal : undefined}
      onPointerDown={navigation ? (event) => event.pointerType === "touch" && setButtons(false) : undefined}
    >
      <div
        ref={scroller}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="metro-flip-view-scroller"
        onKeyDown={keyDown}
      >
        {items.map((item, itemIndex) => {
          const live = Math.abs(itemIndex - index) <= overscan || itemIndex === leaving;
          return (
            <div
              key={getKey(item, itemIndex)}
              role="group"
              aria-label={positionLabel(itemIndex + 1, count)}
              inert={itemIndex !== index}
              data-metro-slot={itemIndex}
              className="metro-flip-view-item"
            >
              {live ? renderItem(item, itemIndex) : null}
            </div>
          );
        })}
      </div>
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
            onClick={() => go(navigationIndex() - 1)}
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
            onClick={() => go(navigationIndex() + 1)}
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
              className="metro-flip-view-mark"
              data-state={itemIndex === index ? "current" : undefined}
              onClick={() => go(itemIndex)}
            />
          ))}
        </div>
      )}
      <div className="metro-visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
