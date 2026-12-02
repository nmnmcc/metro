import { Icon } from "@nmnmcc/metro-core";
import { enterContent } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
import type { PointerEvent, ReactElement, ReactNode, WheelEvent } from "react";

const swipeDistance = 60;
const wheelThreshold = 60;
const wheelPause = 450;

export interface PagerProps {
  /** Names the period in view; a change slides the new period in. */
  periodKey: string;
  /** Direction of the last change: 1 for later, -1 for earlier. */
  direction: number;
  previousLabel: string;
  nextLabel: string;
  onPage: (delta: number) => void;
  /** Vertical wheel pages (Month); otherwise only a horizontal wheel does. */
  verticalWheel: boolean;
  children: ReactNode;
}

/** Shows one period and pages to the one before or after with edge arrows, the wheel, a swipe or the keyboard. */
export function Pager({
  periodKey,
  direction,
  previousLabel,
  nextLabel,
  onPage,
  verticalWheel,
  children,
}: PagerProps): ReactElement {
  const content = useRef<HTMLDivElement>(null);
  const previousKey = useRef(periodKey);
  const wheel = useRef({ total: 0, last: 0, locked: 0 });
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const element = content.current;
    if (!element || previousKey.current === periodKey) return;
    previousKey.current = periodKey;
    const controller = new AbortController();
    const rtl = getComputedStyle(element).direction === "rtl";
    void enterContent([element], { offset: 120 * Math.sign(direction) * (rtl ? -1 : 1), signal: controller.signal });
    return () => controller.abort();
  }, [periodKey, direction]);

  function onWheel(event: WheelEvent<HTMLDivElement>): void {
    if (event.ctrlKey) return;
    const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (!horizontal && !verticalWheel) return;
    const delta = horizontal ? event.deltaX : event.deltaY;
    const state = wheel.current;
    const time = event.timeStamp;
    if (time < state.locked) return;
    if (time - state.last > 200) state.total = 0;
    state.last = time;
    state.total += event.deltaMode === 0 ? delta : delta * 40;
    if (Math.abs(state.total) < wheelThreshold) return;
    const rtl = horizontal && getComputedStyle(event.currentTarget).direction === "rtl";
    onPage((state.total > 0 ? 1 : -1) * (rtl ? -1 : 1));
    state.total = 0;
    state.locked = time + wheelPause;
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === "mouse") return;
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>): void {
    const start = swipe.current;
    swipe.current = null;
    if (start?.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < swipeDistance || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    onPage((dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
  }

  return (
    <div
      className="cal-pager"
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        swipe.current = null;
      }}
    >
      <div ref={content} className="cal-pager-content">
        {children}
      </div>
      <button
        type="button"
        className="cal-pager-arrow"
        data-side="previous"
        aria-label={previousLabel}
        onClick={() => onPage(-1)}
      >
        <Icon name="previous" />
      </button>
      <button
        type="button"
        className="cal-pager-arrow"
        data-side="next"
        aria-label={nextLabel}
        onClick={() => onPage(1)}
      >
        <Icon name="next" />
      </button>
    </div>
  );
}
