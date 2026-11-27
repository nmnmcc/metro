import { classes, useControllableState, useEvent, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import { clearMotion, curves, enterContent, run } from "@nmnmcc/metro-motion";
import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, ReactNode } from "react";
import { linearKeyframes, settlePage, wrapIndex } from "../gesture/gesture.js";
import { forwardScroll, isRtl, linkToScroll, scrollToForward } from "../gesture/scroller.js";
import { useDrag } from "../gesture/use-drag.js";
import { useScrollMotion } from "../gesture/use-scroll-motion.js";

interface PivotContextValue {
  readonly ids: (value: string) => { tab: string; panel: string };
  readonly selected: string;
  readonly rendered: (value: string) => boolean;
}

const PivotContext = createContext<PivotContextValue | null>(null);
/** `true` inside the copies drawn before the first and after the last tab for cyclic swiping. */
const CopyContext = createContext(false);

export interface PivotTabProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  /** Identifies the tab for the pivot's `value` / `onValueChange`. */
  value: string;
  /** Header shown in the pivot's header strip. */
  header: ReactNode;
}

/**
 * One page of a {@link Pivot}: a header in the strip and a tab panel. Content scrolls vertically inside the
 * panel; horizontal gestures belong to the pivot.
 */
export function PivotTab({ value, header: _header, className, children, ...props }: PivotTabProps): ReactElement {
  const context = useContext(PivotContext);
  const copy = useContext(CopyContext);
  const ids = context?.ids(value);
  const selected = context?.selected === value;
  const show = context ? context.rendered(value) : true;
  return (
    <div
      {...props}
      {...(copy
        ? {}
        : {
            role: "tabpanel",
            id: ids?.panel,
            "aria-labelledby": ids?.tab,
            tabIndex: selected ? 0 : -1,
          })}
      inert={!selected || copy}
      className={classes("metro-pivot-panel", className)}
    >
      {show ? children : null}
    </div>
  );
}

export interface PivotProps extends Omit<ComponentPropsWithRef<"div">, "title" | "defaultValue" | "onChange"> {
  /** Small title above the headers: the app or the item the tabs belong to. Shown in capitals. */
  title?: ReactNode;
  /** Accessible name of the tab list (defaults to the title). */
  label?: string;
  /** PivotTab elements. Keep to five or fewer so users keep their bearings. */
  children: ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Render a tab's content only once it has been shown (plus the tabs next to the selected one, so a swipe never
   * reveals an empty page). Visited tabs stay rendered.
   */
  lazy?: boolean;
}

/** Tab strip motion when a header is tapped (strip slides to put the selected header first). */
const stripDuration = 333;

/**
 * Metro pivot: a few peer views behind a header strip (METRO.md §4 flat navigation). The selected header is
 * always first at the start edge in the text color; the others follow in order, muted, and the ones before the
 * selected header wrap around to the end. Swiping the content moves to the next or previous view and loops
 * from the last to the first; the header strip travels with the finger. Tapping a header switches directly.
 *
 * Accessibility follows the tabs pattern: a `tablist` of `tab`s with automatic activation (Left/Right, mirrored
 * for right-to-left, wrap; Home/End), and one `tabpanel` per view.
 */
export function Pivot({
  title,
  label,
  children,
  value,
  defaultValue,
  onValueChange,
  lazy = false,
  className,
  ...props
}: PivotProps): ReactElement {
  const tabs = Children.toArray(children).filter(isValidElement) as ReactElement<PivotTabProps>[];
  const values = tabs.map((tab) => tab.props.value);
  const count = values.length;
  const [selected, setSelected] = useControllableState({
    value,
    defaultValue: defaultValue ?? values[0] ?? "",
    onChange: onValueChange,
  });
  const selectedIndex = Math.max(0, values.indexOf(selected));
  const base = useId();
  const titleId = `${base}-title`;
  const ids = (tabValue: string): { tab: string; panel: string } => {
    const index = Math.max(0, values.indexOf(tabValue));
    return { tab: `${base}-tab-${index}`, panel: `${base}-panel-${index}` };
  };
  const reduced = usePrefersReducedMotion();
  const loop = count > 1;
  const lead = loop ? 1 : 0;
  const scroller = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set([selected]));
  const [viewport, setViewport] = useState(0);
  const settling = useRef(false);
  const { target: scrollTarget, cancel: cancelSlide, play: playSlide } = useScrollMotion(scroller, "x");
  const shownIndex = useRef(selectedIndex);
  const jump = useRef<{ rects: Map<string, DOMRect>; panel: boolean } | null>(null);
  const latest = useRef({ selectedIndex, values });
  useLayoutEffect(() => {
    latest.current = { selectedIndex, values };
  });

  if (!visited.has(selected)) setVisited(new Set([...visited, selected]));

  const rendered = (tabValue: string): boolean => {
    if (!lazy || visited.has(tabValue)) return true;
    const index = values.indexOf(tabValue);
    return Math.min(wrapIndex(index - selectedIndex, count), wrapIndex(selectedIndex - index, count)) <= 1;
  };

  const select = useEvent((index: number) => {
    const next = latest.current.values[index];
    shownIndex.current = index;
    if (next !== undefined && index !== latest.current.selectedIndex) setSelected(next);
  });

  const slotPosition = useCallback((index: number, size: number): number => (index + lead) * size, [lead]);
  const finishScroll = useEvent((element: HTMLElement, position: number): void => {
    const slot = Math.round(position / viewport) - lead;
    const index = wrapIndex(slot, count);
    if (slot !== index) scrollToForward(element, "x", slotPosition(index, viewport));
    select(index);
  });

  // Track the viewport width (each panel is one viewport wide).
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setViewport(element.clientWidth));
    observer.observe(element);
    setViewport(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(
    () => () => {
      cancelSlide();
      settling.current = false;
    },
    [cancelSlide, viewport, count],
  );

  // Keep the selected panel in view; a value from outside, a header tap or Home/End jumps there.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || viewport === 0) return;
    const target = slotPosition(selectedIndex, viewport);
    if (shownIndex.current !== selectedIndex) cancelSlide();
    if (shownIndex.current !== selectedIndex || Math.abs(forwardScroll(element, "x") - target) > 1) {
      if (!settling.current && scrollTarget.current === null) scrollToForward(element, "x", target);
      shownIndex.current = selectedIndex;
    }
    const pending = jump.current;
    jump.current = null;
    if (!pending || reduced) return;
    // Headers slide to their new places; a header that wrapped to the other end fades in there.
    const stripElement = strip.current;
    if (stripElement) {
      const width = stripElement.clientWidth;
      for (const tab of stripElement.querySelectorAll<HTMLElement>("[role=tab]")) {
        const before = pending.rects.get(tab.id);
        if (!before) continue;
        clearMotion(tab);
        const after = tab.getBoundingClientRect();
        const dx = before.left - after.left;
        if (Math.abs(dx) < 1) continue;
        if (Math.abs(dx) > width / 2) {
          void run(tab, [{ opacity: 0 }, { opacity: 1 }], { duration: stripDuration, easing: "linear" });
        } else {
          void run(tab, [{ transform: `translateX(${dx}px)` }, { transform: "none" }], {
            duration: stripDuration,
            easing: curves.exponentialOut,
          });
        }
      }
    }
    if (pending.panel) {
      const panel = element.querySelector<HTMLElement>(`[data-metro-slot="${selectedIndex}"]:not([inert])`);
      if (panel) void enterContent([panel]);
    }
  }, [cancelSlide, selectedIndex, viewport, reduced, scrollTarget, slotPosition]);

  // Selection follows the snap target; resting on a copy jumps by one turn to the real panel.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || viewport === 0) return;
    // The snap target is read from the resting position, so events from before the first layout are harmless.
    const scrollEnd = (): void => {
      if (!settling.current && scrollTarget.current === null) finishScroll(element, forwardScroll(element, "x"));
    };
    element.addEventListener("scrollend", scrollEnd);
    return () => {
      element.removeEventListener("scrollend", scrollEnd);
    };
  });

  // The header strip travels with the content: one panel of swipe moves it by one header.
  useLayoutEffect(() => {
    const element = scroller.current;
    const stripElement = strip.current;
    if (!element || !stripElement || viewport === 0 || reduced || count < 2) return;
    const current = stripElement.querySelector<HTMLElement>("[aria-selected=true]");
    const next = current?.offsetWidth ?? 0;
    const previous = ghost.current?.offsetWidth ?? 0;
    const center = slotPosition(selectedIndex, viewport);
    const fn = (p: number): number =>
      p >= center
        ? (next * Math.min(p - center, viewport)) / viewport
        : (-previous * Math.min(center - p, viewport)) / viewport;
    const max = (count + 2 * lead - 1) * viewport;
    return linkToScroll(
      stripElement,
      element,
      "x",
      linearKeyframes(fn, [center - viewport, center, center + viewport], 0, max),
    );
  }, [selectedIndex, viewport, reduced, count, lead, slotPosition]);

  /** Starts a direct switch: remember the header positions for the strip slide. */
  const jumpTo = (index: number): void => {
    const target = wrapIndex(index, count);
    if (target === selectedIndex && scrollTarget.current === null) return;
    cancelSlide();
    if (target === selectedIndex) {
      playSlide(slotPosition(target, viewport), finishScroll);
      return;
    }
    const rects = new Map<string, DOMRect>();
    for (const tab of strip.current?.querySelectorAll<HTMLElement>("[role=tab]") ?? [])
      rects.set(tab.id, tab.getBoundingClientRect());
    jump.current = { rects, panel: true };
    select(target);
  };

  /** Moves to the next or previous view with the same slide as a swipe. */
  const swipeTo = (direction: 1 | -1): void => {
    const element = scroller.current;
    if (!element || viewport === 0 || count < 2 || settling.current) return;
    const target = (scrollTarget.current ?? slotPosition(selectedIndex, viewport)) / viewport - lead + direction;
    const next = target < -1 || target > count ? wrapIndex(target, count) : target;
    playSlide(slotPosition(next, viewport), finishScroll);
  };

  const dragStart = useRef(0);
  useDrag(scroller, {
    axis: "x",
    disabled: count < 2,
    onStart: () => {
      const element = scroller.current;
      if (!element) return false;
      cancelSlide(false);
      dragStart.current = forwardScroll(element, "x");
      element.dataset["metroSettling"] = "";
      settling.current = true;
      return true;
    },
    onMove: (delta) => {
      const element = scroller.current;
      if (element) scrollToForward(element, "x", dragStart.current + (isRtl(element) ? delta : -delta));
    },
    onEnd: (delta, velocity) => {
      const element = scroller.current;
      settling.current = false;
      if (!element || viewport === 0) return;
      const rtl = isRtl(element);
      const offset = rtl ? delta : -delta;
      const target = settlePage({
        index: latest.current.selectedIndex,
        count,
        offset,
        velocity: rtl ? velocity : -velocity,
        size: viewport,
        loop,
      });
      const step = wrapIndex(target - latest.current.selectedIndex + 1, count) - 1;
      const destination = slotPosition(latest.current.selectedIndex + step, viewport);
      playSlide(destination, finishScroll);
    },
  });

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = isRtl(event.currentTarget);
    let index: number | null = null;
    let adjacent: 1 | -1 | null = null;
    if (event.key === (rtl ? "ArrowLeft" : "ArrowRight")) adjacent = 1;
    else if (event.key === (rtl ? "ArrowRight" : "ArrowLeft")) adjacent = -1;
    else if (event.key === "Home") index = 0;
    else if (event.key === "End") index = count - 1;
    else return;
    event.preventDefault();
    if (adjacent) {
      const intended =
        scrollTarget.current === null || viewport === 0 ? selectedIndex : scrollTarget.current / viewport - lead;
      index = wrapIndex(intended + adjacent, count);
      if (reduced) jumpTo(index);
      else swipeTo(adjacent);
    } else if (index !== null) jumpTo(index);
    const tabValue = values[index ?? 0];
    if (tabValue !== undefined) document.getElementById(ids(tabValue).tab)?.focus();
  };

  const previousTab = tabs[wrapIndex(selectedIndex - 1, count)];
  const context: PivotContextValue = { ids, selected, rendered };

  return (
    <PivotContext value={context}>
      <div {...props} className={classes("metro-pivot", className)}>
        {title && (
          <div id={titleId} className="metro-pivot-title">
            {title}
          </div>
        )}
        <div className="metro-pivot-headers">
          <div
            ref={strip}
            role="tablist"
            aria-orientation="horizontal"
            {...(label ? { "aria-label": label } : title ? { "aria-labelledby": titleId } : {})}
            className="metro-pivot-strip"
            onKeyDown={keyDown}
          >
            {count > 1 && previousTab && (
              <span ref={ghost} className="metro-pivot-header metro-pivot-header--ghost" aria-hidden="true">
                {previousTab.props.header}
              </span>
            )}
            {tabs.map((tab, index) => {
              const tabIds = ids(tab.props.value);
              const current = index === selectedIndex;
              return (
                <button
                  key={tab.props.value}
                  type="button"
                  role="tab"
                  id={tabIds.tab}
                  aria-controls={tabIds.panel}
                  aria-selected={current}
                  tabIndex={current ? 0 : -1}
                  className="metro-pivot-header"
                  style={{ order: wrapIndex(index - selectedIndex, count) }}
                  onClick={() => jumpTo(index)}
                >
                  {tab.props.header}
                </button>
              );
            })}
          </div>
        </div>
        <div ref={scroller} className="metro-pivot-scroller">
          {loop && tabs[count - 1] && (
            <div className="metro-pivot-slot" data-metro-slot={count - 1} inert aria-hidden="true">
              <CopyContext value>{tabs[count - 1]}</CopyContext>
            </div>
          )}
          {tabs.map((tab, index) => (
            <div key={tab.props.value} className="metro-pivot-slot" data-metro-slot={index}>
              {tab}
            </div>
          ))}
          {loop && tabs[0] && (
            <div className="metro-pivot-slot" data-metro-slot={0} inert aria-hidden="true">
              <CopyContext value>{tabs[0]}</CopyContext>
            </div>
          )}
        </div>
      </div>
    </PivotContext>
  );
}
