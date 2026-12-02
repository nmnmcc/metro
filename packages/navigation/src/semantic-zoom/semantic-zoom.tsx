import { Button, Text } from "@nmnmcc/metro-controls";
import {
  Icon,
  byMarker,
  classes,
  focusFirst,
  mergeRefs,
  useControllableState,
  useEvent,
  useMetroPlatform,
} from "@nmnmcc/metro-core";
import { durations, reducedMotion, startMotion, useFadePresence } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  KeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
} from "react";

import { contactDistance, createPinchTracker } from "../gesture/pinch.js";
import { PanRegion } from "../pan-region/pan-region.js";

/** A group of the collection, shown as one tile in the default overview. */
export interface SemanticZoomGroup {
  /** Matches the `data-metro-anchor` of the group in the item view. */
  readonly id: string;
  /** Group name shown on the tile. */
  readonly label: ReactNode;
  /** Supporting text: a count or date range. */
  readonly summary?: ReactNode;
}

export interface SemanticZoomProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** The item view: the full collection, its groups marked with `data-metro-anchor`. */
  children: ReactNode;
  /**
   * The overview: one element per group marked with the same `data-metro-anchor` values. Activating one opens the
   * item view at that group. Leave it out and pass `groups` to get the standard tile overview.
   */
  overview?: ReactNode;
  /** Groups for the standard tile overview, used when `overview` is not set. */
  groups?: readonly SemanticZoomGroup[];
  /** Name that assistive technology reads for the overview. */
  label: string;
  /** Whether the overview is showing. */
  zoomedOut?: boolean;
  /** Whether the overview shows first when `zoomedOut` is not set. */
  defaultZoomedOut?: boolean;
  /** Runs when a pinch, Ctrl + wheel, a key, a button or a picked group switches the view. */
  onZoomedOutChange?: (zoomedOut: boolean) => void;
  /** Keeps the current view: gestures, keys and buttons do not switch. */
  locked?: boolean;
  /**
   * Visible switch above the views (`aria-pressed`), for apps that want a permanent overview control as well as
   * pinch, Ctrl + wheel, Ctrl + Minus/Plus and the desktop zoom-out button.
   */
  showOverviewLabel?: string;
  /** Label of the visible switch while the overview is showing. Set it with `showOverviewLabel`. */
  showItemsLabel?: string;
  /** Name of the desktop zoom-out button that appears at the bottom end corner when the mouse moves. */
  zoomOutLabel?: string;
  /** Pan direction of the default overview; keep it the same as the item view. */
  axis?: "vertical" | "responsive";
  /** Scale of the item view when it zooms out (and inverse for the overview zooming in), 0.2–0.8. */
  zoomFactor?: number;
}

type Origin = { x: number; y: number } | null;

/** The zoom-out button hides this long after the mouse last moved. */
const buttonTimeout = 3000;
/** Minimum distance moved from the last movement that revealed the button. */
const buttonMoveThreshold = 8;
/** View switch duration (ms). */
const zoomDuration = 333;
const noGroups: readonly SemanticZoomGroup[] = [];

function clickOrigin(event: MouseEvent): Origin {
  return event.detail ? { x: event.clientX, y: event.clientY } : null;
}

/** The `data-metro-anchor` values in a view, or null when it marks none. */
function anchorsIn(view: HTMLElement | null): ReadonlySet<string> | null {
  if (!view) return null;
  const ids = new Set<string>();
  for (const element of view.querySelectorAll<HTMLElement>("[data-metro-anchor]")) {
    const id = element.dataset["metroAnchor"];
    if (id) ids.add(id);
  }
  return ids.size > 0 ? ids : null;
}

/** Elements that name an anchor: their own `data-metro-anchor`, or the group anchor of an item in a flat list. */
const ANCHORED = "[data-metro-anchor], [data-metro-group-anchor]";

/** The element's own anchor, then its group's: a list item whose group header is a sibling names it this way. */
function anchorsOf(element: HTMLElement): string[] {
  const { metroAnchor, metroGroupAnchor } = element.dataset;
  return [metroAnchor, metroGroupAnchor].filter((id): id is string => Boolean(id));
}

type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

function clippingBounds(view: HTMLElement): (element: HTMLElement | null) => Bounds {
  const viewport = view.ownerDocument.documentElement;
  const screen = { left: 0, right: viewport.clientWidth, top: 0, bottom: viewport.clientHeight };
  const cache = new Map<HTMLElement, Bounds>();
  const boundsFor = (element: HTMLElement | null): Bounds => {
    if (!element || element === viewport) return screen;
    const saved = cache.get(element);
    if (saved) return saved;
    const parent = boundsFor(element.parentElement);
    const { overflowX, overflowY } = getComputedStyle(element);
    if (overflowX === "visible" && overflowY === "visible") {
      cache.set(element, parent);
      return parent;
    }
    const rect = element.getBoundingClientRect();
    const left = rect.left + element.clientLeft;
    const top = rect.top + element.clientTop;
    const visible = {
      left: overflowX === "visible" ? parent.left : Math.max(parent.left, left),
      right: overflowX === "visible" ? parent.right : Math.min(parent.right, left + element.clientWidth),
      top: overflowY === "visible" ? parent.top : Math.max(parent.top, top),
      bottom: overflowY === "visible" ? parent.bottom : Math.min(parent.bottom, top + element.clientHeight),
    };
    cache.set(element, visible);
    return visible;
  };
  return boundsFor;
}

/**
 * The anchor to keep across the switch. Items often carry their own `data-metro-anchor` for view restore, so walk
 * out from the focused or pointed element to the first anchor the other view also has (its group). Items in a flat
 * list, whose group header sits beside them, name their group with `data-metro-group-anchor`.
 */
function currentAnchor(
  view: HTMLElement | null,
  origin: Origin = null,
  known: ReadonlySet<string> | null = null,
): string | null {
  if (!view) return null;
  const match = (element: HTMLElement): string | null =>
    anchorsOf(element).find((id) => !known || known.has(id)) ?? null;
  const document = view.ownerDocument;
  const reference = origin ? document.elementFromPoint(origin.x, origin.y) : document.activeElement;
  for (
    let anchor = reference?.closest<HTMLElement>(ANCHORED) ?? null;
    anchor && view.contains(anchor);
    anchor = anchor.parentElement?.closest<HTMLElement>(ANCHORED) ?? null
  ) {
    const id = match(anchor);
    if (id) return id;
  }
  const clip = clippingBounds(view);
  for (const element of view.querySelectorAll<HTMLElement>(ANCHORED)) {
    const id = match(element);
    if (!id) continue;
    const bounds = element.getBoundingClientRect();
    const visible = clip(element.parentElement);
    if (
      Math.min(bounds.right, visible.right) > Math.max(bounds.left, visible.left) &&
      Math.min(bounds.bottom, visible.bottom) > Math.max(bounds.top, visible.top)
    )
      return id;
  }
  return null;
}

function focusAnchor(anchor: HTMLElement): void {
  focusFirst(anchor);
  if (!anchor.contains(anchor.ownerDocument.activeElement) && !anchor.matches(":disabled")) {
    const heading = anchor.querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6");
    const target = heading ?? anchor;
    if (!target.hasAttribute("tabindex")) {
      target.tabIndex = -1;
      target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
    }
    target.focus({ preventScroll: true });
  }
  const focused = anchor.ownerDocument.activeElement;
  if (focused instanceof HTMLElement && anchor.contains(focused)) {
    focused.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }
}

/**
 * Show the same collection as items or groups. Pinch closed, use Ctrl + wheel down or Ctrl + Minus, or use the
 * desktop zoom-out button to see groups. Pick a group, spread, use Ctrl + wheel up, or use Ctrl + Plus to return
 * to items. The matching anchor comes into view and receives focus. Desktop views scale and cross-fade around the
 * gesture point. Phones cross-fade. Reduced motion switches at once.
 */
export function SemanticZoom({
  children,
  overview,
  groups = noGroups,
  label,
  zoomedOut: zoomedOutProp,
  defaultZoomedOut = false,
  onZoomedOutChange,
  locked = false,
  showOverviewLabel,
  showItemsLabel,
  zoomOutLabel = "Zoom out",
  axis = "vertical",
  zoomFactor = 0.65,
  className,
  onKeyDown,
  onPointerMove,
  ref,
  ...props
}: SemanticZoomProps): ReactElement {
  const platform = useMetroPlatform();
  const [zoomedOut, setZoomedOut] = useControllableState({
    value: zoomedOutProp,
    defaultValue: defaultZoomedOut,
    onChange: onZoomedOutChange,
  });
  const factor = Math.min(0.8, Math.max(0.2, zoomFactor));
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const itemView = useRef<HTMLDivElement>(null);
  const groupView = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const hasToggle = Boolean(showOverviewLabel && showItemsLabel);
  const keyboardEntry = !hasToggle && !locked;
  const [view, setView] = useState({ out: zoomedOut, leaving: false });
  const [buttonShown, setButtonShown] = useState(false);
  const zoomButton = useRef<HTMLButtonElement>(null);
  const showZoomButton = platform === "desktop" && !locked && buttonShown && !zoomedOut;
  const zoomButtonPresent = useFadePresence(zoomButton, showZoomButton);
  const pending = useRef<{ anchor: string | null; origin: Origin } | null>(null);
  const zoomPlayback = useRef<MotionPlayback[]>([]);
  const bouncePlayback = useRef<MotionPlayback | null>(null);

  /** A pinch or Ctrl + wheel past the last view nudges the view (it cannot zoom further). */
  const bounce = (out: boolean): void => {
    const activeView = zoomedOut ? groupView.current : itemView.current;
    if (
      !activeView ||
      zoomPlayback.current.length > 0 ||
      bouncePlayback.current ||
      reducedMotion() ||
      platform === "phone"
    )
      return;
    const scale = out ? 0.97 : 1.03;
    const playback = startMotion(activeView, [{ scale: "1" }, { scale: String(scale) }, { scale: "1" }], {
      duration: zoomDuration,
      easing: "ease-out",
    });
    bouncePlayback.current = playback;
    void (async () => {
      await playback.finished;
      if (bouncePlayback.current === playback) bouncePlayback.current = null;
    })();
  };

  const change = useEvent((out: boolean, origin: Origin, anchor?: string) => {
    if (locked) return;
    if (out === zoomedOut) {
      if (origin) bounce(out);
      return;
    }
    const from = out ? itemView.current : groupView.current;
    const to = out ? groupView.current : itemView.current;
    pending.current = { anchor: anchor ?? currentAnchor(from, origin, anchorsIn(to)), origin };
    setButtonShown(false);
    setZoomedOut(out);
  });

  // After a switch: bring the anchor into view, move focus, and animate both views.
  useLayoutEffect(() => {
    if (view.out === zoomedOut) {
      // Release the held exit only once the outgoing view is hidden in the DOM.
      if (!view.leaving) {
        for (const playback of zoomPlayback.current) playback.cancel();
        zoomPlayback.current = [];
      }
      return;
    }
    const switching = pending.current;
    pending.current = null;
    const incoming = zoomedOut ? groupView.current : itemView.current;
    const outgoing = zoomedOut ? itemView.current : groupView.current;
    const active = outgoing?.ownerDocument.activeElement;
    const restoreFocus = switching !== null || outgoing?.contains(active ?? null);
    const anchor = switching?.anchor ?? currentAnchor(outgoing, null, anchorsIn(incoming)) ?? groups[0]?.id ?? null;
    const target = incoming ? byMarker(incoming, "anchor", anchor) : null;
    // Keep the outgoing DOM active through the commit so a controlled change can read its anchor and focus.
    if (incoming) incoming.inert = false;
    if (outgoing) outgoing.inert = true;
    target?.scrollIntoView({ block: "nearest", inline: "start", behavior: "instant" });
    if (restoreFocus) {
      if (target) focusAnchor(target);
      if (!incoming?.contains(incoming.ownerDocument.activeElement)) {
        (toggle.current ?? root.current)?.focus({ preventScroll: true });
      }
    }
    const stageElement = stage.current;
    const animate = incoming && outgoing && stageElement && !reducedMotion();
    setView({ out: zoomedOut, leaving: Boolean(animate) });
    if (!animate) {
      for (const playback of zoomPlayback.current) playback.cancel();
      zoomPlayback.current = [];
      bouncePlayback.current?.cancel();
      bouncePlayback.current = null;
      return;
    }
    const bounds = stageElement.getBoundingClientRect();
    const origin = switching?.origin ?? {
      x: bounds.left + bounds.width / 2,
      y: bounds.top + Math.min(bounds.height, window.innerHeight) / 2,
    };
    const transformOrigin = `${origin.x - bounds.left}px ${origin.y - bounds.top}px`;
    const timing: KeyframeAnimationOptions = { duration: zoomDuration, easing: "ease-in-out" };
    const animations =
      platform === "phone"
        ? [
            startMotion(incoming, [{ opacity: 0 }, { opacity: 1 }], { duration: durations.standard }),
            startMotion(outgoing, [{ opacity: 1 }, { opacity: 0 }], { duration: durations.quick, fill: "forwards" }),
          ]
        : [
            startMotion(
              incoming,
              [
                { transformOrigin, scale: String(zoomedOut ? 1 / factor : factor), opacity: 0 },
                { transformOrigin, scale: "1", opacity: 1 },
              ],
              timing,
            ),
            startMotion(
              outgoing,
              [
                { transformOrigin, scale: "1", opacity: 1 },
                { transformOrigin, scale: String(zoomedOut ? factor : 1 / factor), opacity: 0 },
              ],
              { ...timing, fill: "forwards" },
            ),
          ];
    for (const playback of zoomPlayback.current) playback.cancel();
    bouncePlayback.current?.cancel();
    bouncePlayback.current = null;
    zoomPlayback.current = animations;
    void (async () => {
      await Promise.all(animations.map((animation) => animation.finished));
      if (zoomPlayback.current !== animations) return;
      setView({ out: zoomedOut, leaving: false });
    })();
  }, [view.out, view.leaving, zoomedOut, factor, platform, groups]);

  useLayoutEffect(
    () => () => {
      for (const playback of zoomPlayback.current) playback.cancel();
      zoomPlayback.current = [];
      bouncePlayback.current?.cancel();
      bouncePlayback.current = null;
    },
    [],
  );

  // Ctrl + wheel (and touchpad pinch, which browsers report as Ctrl + wheel) switches views.
  useEffect(() => {
    const element = root.current;
    if (!element || locked) return;
    const wheel = (event: WheelEvent): void => {
      if (event.defaultPrevented || !event.ctrlKey || event.deltaY === 0) return;
      event.preventDefault();
      change(event.deltaY > 0, { x: event.clientX, y: event.clientY });
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [change, locked]);

  // Two-finger pinch: closer zooms out, apart zooms in.
  useEffect(() => {
    const element = root.current;
    if (!element || locked) return;
    const contacts = new Map<number, { x: number; y: number }>();
    const tracker = createPinchTracker();
    const down = (event: PointerEvent): void => {
      if (event.pointerType !== "touch") return;
      contacts.set(event.pointerId, { x: event.clientX, y: event.clientY });
      tracker.reset();
    };
    const move = (event: PointerEvent): void => {
      if (!contacts.has(event.pointerId)) return;
      contacts.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (contacts.size !== 2) return;
      const [a, b] = Array.from(contacts.values());
      if (!a || !b) return;
      event.preventDefault();
      const direction = tracker.update(contactDistance(a, b));
      if (direction) change(direction === "out", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    };
    const up = (event: PointerEvent): void => {
      contacts.delete(event.pointerId);
      tracker.reset();
    };
    element.addEventListener("pointerdown", down, { capture: true });
    element.addEventListener("pointermove", move, { capture: true });
    element.addEventListener("pointerup", up, { capture: true });
    element.addEventListener("pointercancel", up, { capture: true });
    return () => {
      element.removeEventListener("pointerdown", down, { capture: true });
      element.removeEventListener("pointermove", move, { capture: true });
      element.removeEventListener("pointerup", up, { capture: true });
      element.removeEventListener("pointercancel", up, { capture: true });
    };
  }, [change, locked]);

  // Desktop zoom-out button: shown while the mouse moves over the item view, hidden after it rests.
  const lastMouse = useRef<{ x: number; y: number } | null>(null);
  const hideTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);
  const pointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    onPointerMove?.(event);
    if (event.defaultPrevented || event.pointerType === "touch" || platform === "phone" || zoomedOut || locked) return;
    const last = lastMouse.current;
    if (
      last &&
      Math.abs(event.clientX - last.x) <= buttonMoveThreshold &&
      Math.abs(event.clientY - last.y) <= buttonMoveThreshold
    )
      return;
    lastMouse.current = { x: event.clientX, y: event.clientY };
    setButtonShown(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setButtonShown(false), buttonTimeout);
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || locked || !(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.key === "-" || event.key === "_" || event.code === "NumpadSubtract") {
      event.preventDefault();
      change(true, null);
    } else if (event.key === "=" || event.key === "+" || event.code === "NumpadAdd") {
      event.preventDefault();
      change(false, null);
    }
  };

  const pick = (event: MouseEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || locked || !zoomedOut || !(event.target instanceof Element)) return;
    const group = event.target.closest<HTMLElement>("[data-metro-anchor]");
    if (!group || !groupView.current?.contains(group)) return;
    event.preventDefault();
    change(false, clickOrigin(event), group.dataset["metroAnchor"]);
  };

  const overviewContent = overview ?? (
    <PanRegion label={label} orientation={axis === "responsive" ? "responsive" : "vertical"}>
      <div className="metro-semantic-zoom-groups">
        {groups.map((group) => (
          <Button
            key={group.id}
            data-metro-anchor={group.id}
            className="metro-semantic-zoom-group"
            aria-disabled={locked || undefined}
          >
            <Text textStyle="subtitle">{group.label}</Text>
            {group.summary}
          </Button>
        ))}
      </div>
    </PanRegion>
  );

  return (
    <div
      tabIndex={keyboardEntry ? 0 : -1}
      role={keyboardEntry ? "group" : undefined}
      aria-label={keyboardEntry ? label : undefined}
      aria-keyshortcuts={keyboardEntry ? "Control+- Control+= Meta+- Meta+=" : undefined}
      {...props}
      ref={mergeRefs(root, ref)}
      className={classes("metro-semantic-zoom", `metro-semantic-zoom--${axis}`, className)}
      data-zoomed-out={zoomedOut || undefined}
      data-locked={locked || undefined}
      onKeyDown={keyDown}
      onPointerMove={pointerMove}
    >
      {hasToggle && (
        <Button
          ref={toggle}
          className="metro-semantic-zoom-toggle"
          aria-pressed={zoomedOut}
          disabled={locked}
          onClick={(event) => change(!zoomedOut, clickOrigin(event))}
        >
          <Icon name="grid" />
          {zoomedOut ? showItemsLabel : showOverviewLabel}
        </Button>
      )}
      <div ref={stage} className="metro-semantic-zoom-stage">
        <div
          ref={itemView}
          hidden={zoomedOut && view.out && !view.leaving}
          inert={view.out}
          className="metro-semantic-zoom-view metro-semantic-zoom-items"
        >
          {children}
        </div>
        <div
          ref={groupView}
          hidden={!zoomedOut && !view.out && !view.leaving}
          inert={!view.out}
          className="metro-semantic-zoom-view metro-semantic-zoom-overview"
          onClick={pick}
        >
          {overviewContent}
        </div>
        {platform === "desktop" && !locked && (
          <button
            ref={zoomButton}
            type="button"
            tabIndex={-1}
            aria-label={zoomOutLabel}
            title={zoomOutLabel}
            data-state={showZoomButton ? "visible" : "hidden"}
            inert={!showZoomButton}
            hidden={!zoomButtonPresent}
            className="metro-semantic-zoom-button"
            onClick={() => change(true, null)}
          >
            <span className="metro-semantic-zoom-button-glyph">
              <Icon name="minus" />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
