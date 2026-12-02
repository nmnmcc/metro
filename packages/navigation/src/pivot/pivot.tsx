import {
  classes,
  useControllableState,
  useEvent,
  useMetroDirection,
  usePrefersReducedMotion,
} from "@nmnmcc/metro-core";
import { curves, enterContent, run } from "@nmnmcc/metro-motion";
import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, ReactNode } from "react";

import { linearKeyframes, settlePage, wrapIndex } from "../gesture/gesture.js";
import { forwardScroll, isRtl, linkToScroll, scrollToForward } from "../gesture/scroller.js";
import { useDrag } from "../gesture/use-drag.js";
import { useScrollMotion } from "../gesture/use-scroll-motion.js";
import { bindWrapLayers, refreshWrapLayers } from "../gesture/wrap-layers.js";

interface PivotContextValue {
  readonly ids: (value: string) => { tab: string; panel: string };
  readonly selected: string;
  readonly rendered: (value: string) => boolean;
}

interface SelectionRequest {
  readonly index: number;
  readonly focus: boolean;
  readonly headers?: ReadonlyMap<string, DOMRect>;
}

const PivotContext = createContext<PivotContextValue | null>(null);

export interface PivotTabProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  /** Names the tab for the pivot's `value` / `onValueChange`. */
  value: string;
  /** Header shown in the pivot's header strip. */
  header: ReactNode;
}

/**
 * One page of a `Pivot`: a header in the strip and a tab panel. Content scrolls vertically inside the panel;
 * horizontal gestures belong to the pivot.
 */
export function PivotTab({ value, header: _header, className, children, ...props }: PivotTabProps): ReactElement {
  const context = useContext(PivotContext);
  const ids = context?.ids(value);
  const selected = context?.selected === value;
  const show = context ? context.rendered(value) : true;
  return (
    <div
      {...props}
      role="tabpanel"
      id={ids?.panel}
      aria-labelledby={ids?.tab}
      tabIndex={selected ? 0 : -1}
      inert={!selected}
      className={classes("metro-pivot-panel", className)}
    >
      {show ? children : null}
    </div>
  );
}

export interface PivotProps extends Omit<ComponentPropsWithRef<"div">, "title" | "defaultValue" | "onChange"> {
  /** Small title above the headers: the app or the item the tabs belong to. Shown in capitals. */
  title?: ReactNode;
  /** Name that assistive technology reads for the tab list (defaults to the title). */
  label?: string;
  /** PivotTab elements. Keep to five or fewer so users keep their bearings. */
  children: ReactNode;
  /** Value of the selected tab. */
  value?: string;
  /** Tab selected first when `value` is not set. Defaults to the first tab. */
  defaultValue?: string;
  /** Runs with the new tab's value after a swipe, a tap on a header or a key press. */
  onValueChange?: (value: string) => void;
  /**
   * Render a tab's content only once it has been shown (plus the tabs next to the selected one, so a swipe never
   * reveals an empty page). Visited tabs stay rendered.
   */
  lazy?: boolean;
}

/** Tab strip motion when a header is tapped (strip slides to put the selected header first). */
const stripDuration = 333;

/** Headers slide to their new places; a header that wraps to the other end fades in there. */
function animateHeaders(strip: HTMLElement, previous: ReadonlyMap<string, DOMRect>, signal: AbortSignal): void {
  const width = strip.clientWidth;
  for (const tab of strip.querySelectorAll<HTMLElement>("[role=tab]")) {
    const before = previous.get(tab.id);
    if (!before) continue;
    const dx = before.left - tab.getBoundingClientRect().left;
    if (Math.abs(dx) < 1) continue;
    if (Math.abs(dx) > width / 2) {
      void run(tab, [{ opacity: 0 }, { opacity: 1 }], { duration: stripDuration, easing: "linear" }, { signal });
    } else {
      void run(
        tab,
        [{ transform: `translateX(${dx}px)` }, { transform: "none" }],
        { duration: stripDuration, easing: curves.exponentialOut },
        { signal },
      );
    }
  }
}

/**
 * Use a pivot to switch between views at the same level. The selected header comes first in the text color. The
 * rest use the muted color. Headers before the selected one wrap to the end. The header strip follows the finger.
 * Swipes move to the next or previous view and wrap at the ends. Tapping a header opens it at once.
 *
 * The `tablist` has one `tab` and `tabpanel` per view. Left and Right move and select a tab, mirror for
 * right-to-left writing, and wrap. Home and End select the first and last tabs.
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
  dir,
  ...props
}: PivotProps): ReactElement {
  const { tabs, values } = useMemo(() => {
    const items = Children.toArray(children).filter(
      (child): child is ReactElement<PivotTabProps> =>
        isValidElement<PivotTabProps>(child) && typeof child.props.value === "string",
    );
    return { tabs: items, values: items.map((tab) => tab.props.value) };
  }, [children]);
  const count = values.length;
  const [selection, setSelected] = useControllableState({
    value,
    defaultValue: defaultValue ?? values[0] ?? "",
    onChange: onValueChange,
  });
  const selectedIndex = Math.max(0, values.indexOf(selection));
  const selected = values[selectedIndex] ?? "";
  const base = useId();
  const titleId = `${base}-title`;
  const ids = useCallback(
    (tabValue: string): { tab: string; panel: string } => {
      const index = Math.max(0, values.indexOf(tabValue));
      return { tab: `${base}-tab-${index}`, panel: `${base}-panel-${index}` };
    },
    [base, values],
  );
  const providerDirection = useMetroDirection();
  const direction = dir ?? providerDirection;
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
  const [request, setRequest] = useState<SelectionRequest | null>(null);
  const handledRequest = useRef<SelectionRequest | null>(null);
  const directMotion = useRef<AbortController | null>(null);

  if (!visited.has(selected)) setVisited(new Set([...visited, selected]));

  const rendered = useCallback(
    (tabValue: string): boolean => {
      if (!lazy || visited.has(tabValue)) return true;
      const index = values.indexOf(tabValue);
      return Math.min(wrapIndex(index - selectedIndex, count), wrapIndex(selectedIndex - index, count)) <= 1;
    },
    [count, lazy, selectedIndex, values, visited],
  );

  const select = (nextRequest: SelectionRequest): void => {
    const next = values[nextRequest.index];
    if (next === undefined || nextRequest.index === selectedIndex) return;
    // Realign even if a controlled owner declines the request and leaves its value unchanged.
    setRequest(nextRequest);
    setSelected(next);
  };

  const slotPosition = useCallback((index: number, size: number): number => (index + lead) * size, [lead]);
  const stopDirectMotion = useCallback((): void => {
    directMotion.current?.abort();
    directMotion.current = null;
  }, []);
  const alignPanel = useCallback(
    (element: HTMLElement, index: number): void => {
      const target = slotPosition(index, viewport);
      if (viewport === 0 || Math.abs(forwardScroll(element, "x") - target) <= 1) return;
      const snapDisabled = Object.hasOwn(element.dataset, "metroSettling");
      element.dataset["metroSettling"] = "";
      scrollToForward(element, "x", target);
      refreshWrapLayers(element);
      if (!snapDisabled) delete element.dataset["metroSettling"];
    },
    [slotPosition, viewport],
  );

  const focusHeader = useEvent((index: number): void => {
    const tabValue = values[index];
    const element = strip.current;
    if (element && tabValue !== undefined) {
      element.ownerDocument.getElementById(ids(tabValue).tab)?.focus({ preventScroll: true });
    }
  });

  const finishScroll = useEvent((element: HTMLElement, position: number): void => {
    if (viewport === 0 || viewport !== element.clientWidth) return;
    const slot = Math.round(position / viewport) - lead;
    const index = wrapIndex(slot, count);
    alignPanel(element, index);
    select({ index, focus: element.contains(element.ownerDocument.activeElement) });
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

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || viewport === 0 || tabs.length < 2) return;
    return bindWrapLayers(element);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- rebinding reads the changed writing direction
  }, [direction, tabs, viewport]);

  // Realign before the browser draws when selection, controlled input or the scroller's measurements change.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || viewport === 0 || count === 0) return;
    const focused = element.ownerDocument.activeElement;
    const stripElement = strip.current;
    const inactiveHeader = stripElement?.contains(focused) && focused?.matches('[role="tab"][aria-selected="false"]');
    const inactivePanel = element.contains(focused) && focused?.closest(".metro-pivot-panel[inert]");
    const pending = request === handledRequest.current ? null : request;
    handledRequest.current = request;
    alignPanel(element, selectedIndex);
    if (pending?.focus || inactiveHeader || inactivePanel) focusHeader(selectedIndex);
    if (pending?.headers && pending.index === selectedIndex && stripElement && !reduced) {
      const motion = new AbortController();
      directMotion.current = motion;
      const panel = element.querySelector<HTMLElement>(
        `[data-metro-slot="${selectedIndex}"]:not([inert]) .metro-pivot-panel`,
      );
      animateHeaders(stripElement, pending.headers, motion.signal);
      if (panel) void enterContent([panel], { signal: motion.signal });
    }
    return () => {
      cancelSlide();
      stopDirectMotion();
      settling.current = false;
    };
  }, [
    alignPanel,
    cancelSlide,
    count,
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- alignment reads the changed writing direction
    direction,
    focusHeader,
    reduced,
    request,
    selectedIndex,
    stopDirectMotion,
    viewport,
  ]);

  // Selection follows the snap target; resting on a copy jumps by one turn to the real panel.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || viewport === 0) return;
    const scrollEnd = (event: Event): void => {
      if (event.target !== element) return;
      if (!settling.current && scrollTarget.current === null) finishScroll(element, forwardScroll(element, "x"));
    };
    const scroll = (): void => {
      if (Math.abs(forwardScroll(element, "x") - slotPosition(selectedIndex, viewport)) > 1) stopDirectMotion();
    };
    element.addEventListener("scroll", scroll, { passive: true });
    element.addEventListener("scrollend", scrollEnd);
    return () => {
      element.removeEventListener("scroll", scroll);
      element.removeEventListener("scrollend", scrollEnd);
    };
  }, [finishScroll, scrollTarget, selectedIndex, slotPosition, stopDirectMotion, viewport]);

  // The header strip travels with the content: one panel of swipe moves it by one header.
  useLayoutEffect(() => {
    const element = scroller.current;
    const stripElement = strip.current;
    if (!element || !stripElement || viewport === 0 || reduced || count < 2) return;
    const current = element.ownerDocument.getElementById(ids(selected).tab);
    const previousHeader = ghost.current;
    const center = slotPosition(selectedIndex, viewport);
    const max = (count + 2 * lead - 1) * viewport;
    let unlink: (() => void) | undefined;
    const update = (): void => {
      const next = current?.offsetWidth ?? 0;
      const previous = previousHeader?.offsetWidth ?? 0;
      const shift = (position: number): number =>
        position >= center
          ? (next * Math.min(position - center, viewport)) / viewport
          : (-previous * Math.min(center - position, viewport)) / viewport;
      unlink?.();
      unlink = linkToScroll(
        stripElement,
        element,
        "x",
        linearKeyframes(shift, [center - viewport, center, center + viewport], 0, max),
      );
    };
    const observer = new ResizeObserver(update);
    if (current) observer.observe(current, { box: "border-box" });
    if (previousHeader) observer.observe(previousHeader, { box: "border-box" });
    update();
    return () => {
      observer.disconnect();
      unlink?.();
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- rebinding reads the changed writing direction
  }, [ids, selected, selectedIndex, viewport, reduced, count, direction, lead, slotPosition]);

  /** Starts a direct switch: remember the header positions for the strip slide. */
  const jumpTo = (index: number, keyboard = false): void => {
    const target = wrapIndex(index, count);
    const element = scroller.current;
    settling.current = false;
    if (target === selectedIndex) {
      if (element) {
        cancelSlide();
        alignPanel(element, target);
      }
      if (keyboard) focusHeader(target);
      return;
    }
    const headers = new Map<string, DOMRect>();
    for (const tab of strip.current?.querySelectorAll<HTMLElement>("[role=tab]") ?? [])
      headers.set(tab.id, tab.getBoundingClientRect());
    cancelSlide();
    select({
      index: target,
      headers,
      focus: keyboard || !!element?.contains(element.ownerDocument.activeElement),
    });
  };

  const dragStart = useRef({ position: 0, slot: 0 });
  useDrag(scroller, {
    axis: "x",
    disabled: count < 2,
    onStart: () => {
      const element = scroller.current;
      if (!element || viewport === 0) return false;
      cancelSlide(false);
      stopDirectMotion();
      const position = forwardScroll(element, "x");
      dragStart.current = { position, slot: Math.round(position / viewport) };
      element.dataset["metroSettling"] = "";
      settling.current = true;
      return true;
    },
    onMove: (delta) => {
      const element = scroller.current;
      if (!element || !settling.current) return;
      const start = dragStart.current;
      const position = start.position + (isRtl(element) ? delta : -delta);
      const lower = (start.slot - 1) * viewport;
      const upper = (start.slot + 1) * viewport;
      scrollToForward(element, "x", Math.max(lower, Math.min(upper, position)));
    },
    onEnd: (delta, velocity) => {
      const element = scroller.current;
      if (!settling.current) return;
      settling.current = false;
      if (!element || viewport === 0) return;
      const rtl = isRtl(element);
      // The edge copies are real snap slots. Using their indices keeps the exit direction with exactly two tabs.
      const start = dragStart.current;
      const targetSlot = settlePage({
        index: start.slot,
        count: count + 2 * lead,
        offset: start.position - start.slot * viewport + (rtl ? delta : -delta),
        velocity: rtl ? velocity : -velocity,
        size: viewport,
        loop: false,
      });
      playSlide(targetSlot * viewport, finishScroll);
    },
  });

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = isRtl(event.currentTarget);
    let index: number;
    if (event.key === (rtl ? "ArrowLeft" : "ArrowRight")) index = selectedIndex + 1;
    else if (event.key === (rtl ? "ArrowRight" : "ArrowLeft")) index = selectedIndex - 1;
    else if (event.key === "Home") index = 0;
    else if (event.key === "End") index = count - 1;
    else return;
    event.preventDefault();
    jumpTo(index, true);
  };

  const previousTab = tabs[wrapIndex(selectedIndex - 1, count)];
  const context = useMemo<PivotContextValue>(() => ({ ids, selected, rendered }), [ids, rendered, selected]);

  return (
    <PivotContext value={context}>
      <div {...props} dir={dir} className={classes("metro-pivot", className)}>
        {title && (
          <div id={titleId} className="metro-pivot-title">
            {title}
          </div>
        )}
        <div className="metro-pivot-headers">
          <div
            ref={strip}
            role="tablist"
            tabIndex={-1}
            aria-orientation="horizontal"
            {...(label ? { "aria-label": label } : title ? { "aria-labelledby": titleId } : {})}
            className="metro-pivot-strip"
            onKeyDown={keyDown}
          >
            {count > 1 && previousTab && (
              <span ref={ghost} className="metro-pivot-header metro-pivot-header--ghost" aria-hidden="true" inert>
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
            <div className="metro-pivot-slot" data-metro-slot={count - 1} inert aria-hidden="true" />
          )}
          {tabs.map((tab, index) => (
            <div key={tab.props.value} className="metro-pivot-slot" data-metro-slot={index}>
              <div className="metro-pivot-slide" data-metro-wrap-layer="">
                {tab}
              </div>
            </div>
          ))}
          {loop && tabs[0] && <div className="metro-pivot-slot" data-metro-slot={0} inert aria-hidden="true" />}
        </div>
      </div>
    </PivotContext>
  );
}
