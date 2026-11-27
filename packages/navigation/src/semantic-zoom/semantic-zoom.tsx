import {
  Icon,
  activePan,
  byMarker,
  classes,
  focusFirst,
  mergeRefs,
  useControllableState,
  useEvent,
  useMetroPlatform,
  visibleAnchor,
} from "@nmnmcc/metro-core";
import { Button, Text } from "@nmnmcc/metro-controls";
import { durations, reducedMotion, run, startMotion, useFadePresence } from "@nmnmcc/metro-motion";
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
  readonly label: ReactNode;
  /** Supporting text: a count or date range. */
  readonly summary?: ReactNode;
}

export interface SemanticZoomProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** The item view: the full collection, its groups marked with `data-metro-anchor`. */
  children: ReactNode;
  /**
   * The overview: one element per group marked with the same `data-metro-anchor` values. Activating one opens
   * the item view at that group. Omit it and pass `groups` to get the standard tile overview.
   */
  overview?: ReactNode;
  groups?: readonly SemanticZoomGroup[];
  /** Accessible name of the overview. */
  label: string;
  zoomedOut?: boolean;
  defaultZoomedOut?: boolean;
  onZoomedOutChange?: (zoomedOut: boolean) => void;
  /** Keeps the current view: gestures, keys and buttons do not switch. */
  locked?: boolean;
  /**
   * Visible switch above the views (`aria-pressed`), for apps that want a permanent overview control in
   * addition to pinch, Ctrl + wheel, Ctrl + Minus/Plus and the desktop zoom-out button.
   */
  showOverviewLabel?: string;
  showItemsLabel?: string;
  /** Name of the desktop zoom-out button that appears at the bottom end corner when the mouse moves. */
  zoomOutLabel?: string;
  /** Pan direction of the default overview; keep it the same as the item view (METRO.md §4). */
  axis?: "vertical" | "responsive";
  /** Scale of the item view when it zooms out (and inverse for the overview zooming in), 0.2–0.8. */
  zoomFactor?: number;
}

type Origin = { x: number; y: number } | null;

/** The zoom-out button hides this long after the mouse last moved. */
const buttonTimeout = 3000;
/** Mouse moves smaller than this (px) do not reveal the button. */
const buttonMoveThreshold = 8;
/** View switch duration (ms). */
const zoomDuration = 333;

/**
 * Metro Semantic Zoom (METRO.md §4): an item view and a group overview of the same collection. Pinch closed,
 * Ctrl + wheel down, Ctrl + Minus or the desktop zoom-out button show the overview; picking a group, spreading,
 * Ctrl + wheel up or Ctrl + Plus return to the items with that group in view. The anchor in view and keyboard
 * focus move to the matching element of the other view. On desktop the views scale and cross-fade around the
 * point of the gesture; on phone they cross-fade; with reduced motion they switch at once.
 */
export function SemanticZoom({
  children,
  overview,
  groups = [],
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
  const [leaving, setLeaving] = useState<"items" | "overview" | null>(null);
  const [buttonShown, setButtonShown] = useState(false);
  const zoomButton = useRef<HTMLButtonElement>(null);
  const showZoomButton = platform === "desktop" && !locked && buttonShown && !zoomedOut;
  const zoomButtonPresent = useFadePresence(zoomButton, showZoomButton);
  const pending = useRef<{ anchor: string | null; origin: Origin; restoreFocus: boolean } | null>(null);
  const shown = useRef(zoomedOut);
  const zoomPlayback = useRef<MotionPlayback[]>([]);

  /** The anchor that represents where the user is in a view: the focused one, else the first visible one. */
  const currentAnchor = (view: HTMLElement | null): string | null => {
    if (!view) return null;
    const active = view.contains(document.activeElement) ? document.activeElement : null;
    const focused = active?.closest("[data-metro-anchor]")?.getAttribute("data-metro-anchor");
    if (focused) return focused;
    const pan = activePan(view);
    const viewport = pan?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    return (
      visibleAnchor(pan ?? view, viewport, pan ? "horizontal" : "vertical")?.getAttribute("data-metro-anchor") ?? null
    );
  };

  const change = useEvent((out: boolean, origin: Origin, anchor?: string | null) => {
    if (locked || out === zoomedOut) {
      if (!locked && origin) bounce(out);
      return;
    }
    const from = out ? itemView.current : groupView.current;
    pending.current = {
      anchor: anchor !== undefined ? anchor : (currentAnchor(from) ?? groups[0]?.id ?? null),
      origin,
      restoreFocus: true,
    };
    setButtonShown(false);
    setZoomedOut(out);
  });

  /** A pinch or Ctrl + wheel past the last view nudges the view (it cannot zoom further). */
  const bounce = (out: boolean): void => {
    const view = zoomedOut ? groupView.current : itemView.current;
    if (!view || reducedMotion() || platform === "phone") return;
    const scale = out ? 0.97 : 1.03;
    void run(view, [{ scale: "1" }, { scale: String(scale) }, { scale: "1" }], {
      duration: zoomDuration,
      easing: "ease-out",
    });
  };

  // After a switch: bring the anchor into view, move focus, and animate both views.
  useLayoutEffect(() => {
    if (shown.current === zoomedOut) return;
    shown.current = zoomedOut;
    const switching = pending.current ?? {
      anchor: currentAnchor(zoomedOut ? itemView.current : groupView.current),
      origin: null,
      restoreFocus: false,
    };
    pending.current = null;
    const incoming = zoomedOut ? groupView.current : itemView.current;
    const outgoing = zoomedOut ? itemView.current : groupView.current;
    const target = incoming ? byMarker(incoming, "anchor", switching.anchor) : null;
    if (target) target.scrollIntoView({ block: "nearest", inline: "start" });
    if (switching.restoreFocus) {
      if (target) focusFirst(target);
      if (!target || !incoming?.contains(document.activeElement))
        (toggle.current ?? incoming)?.focus({ preventScroll: true });
    }
    const stageElement = stage.current;
    if (!incoming || !outgoing || !stageElement || reducedMotion()) {
      for (const playback of zoomPlayback.current) playback.cancel();
      zoomPlayback.current = [];
      setLeaving(null);
      return;
    }
    setLeaving(zoomedOut ? "items" : "overview");
    const bounds = stageElement.getBoundingClientRect();
    const origin = switching.origin ?? {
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
    zoomPlayback.current = animations;
    void (async () => {
      await Promise.all(animations.map((animation) => animation.finished));
      if (zoomPlayback.current !== animations) return;
      for (const animation of animations) animation.cancel();
      zoomPlayback.current = [];
      setLeaving(null);
    })();
  }, [zoomedOut, factor, platform]);

  useLayoutEffect(
    () => () => {
      for (const playback of zoomPlayback.current) playback.cancel();
      zoomPlayback.current = [];
    },
    [],
  );

  // Ctrl + wheel (and touchpad pinch, which browsers report as Ctrl + wheel) switches views.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const wheel = (event: WheelEvent): void => {
      if (!event.ctrlKey || event.deltaY === 0) return;
      event.preventDefault();
      change(event.deltaY > 0, { x: event.clientX, y: event.clientY });
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [change]);

  // Two-finger pinch: closer zooms out, apart zooms in.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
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
  }, [change]);

  // Desktop zoom-out button: shown while the mouse moves over the item view, hidden after it rests.
  const lastMouse = useRef<{ x: number; y: number } | null>(null);
  const hideTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);
  const pointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === "touch" || platform === "phone" || zoomedOut || locked) return;
    const last = lastMouse.current;
    lastMouse.current = { x: event.clientX, y: event.clientY };
    if (
      last &&
      Math.abs(event.clientX - last.x) <= buttonMoveThreshold &&
      Math.abs(event.clientY - last.y) <= buttonMoveThreshold
    )
      return;
    setButtonShown(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setButtonShown(false), buttonTimeout);
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.key === "-" || event.key === "_" || event.code === "NumpadSubtract") {
      event.preventDefault();
      change(true, null);
    } else if (event.key === "=" || event.key === "+" || event.code === "NumpadAdd") {
      event.preventDefault();
      change(false, null);
    }
  };

  const pick = (event: MouseEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || !zoomedOut || !(event.target instanceof Element)) return;
    const group = event.target.closest<HTMLElement>("[data-metro-anchor]");
    if (!group || !groupView.current?.contains(group)) return;
    event.preventDefault();
    change(false, { x: event.clientX, y: event.clientY }, group.getAttribute("data-metro-anchor"));
  };

  const overviewContent = overview ?? (
    <PanRegion label={label} orientation={axis === "responsive" ? "responsive" : "vertical"}>
      <div className="metro-semantic-zoom-groups">
        {groups.map((group) => (
          <Button key={group.id} data-metro-anchor={group.id} className="metro-semantic-zoom-group">
            <Text textStyle="subtitle">{group.label}</Text>
            {group.summary}
          </Button>
        ))}
      </div>
    </PanRegion>
  );

  return (
    <div
      {...props}
      ref={mergeRefs(root, ref)}
      className={classes("metro-semantic-zoom", `metro-semantic-zoom--${axis}`, className)}
      data-zoomed-out={zoomedOut || undefined}
      onKeyDown={keyDown}
      onPointerMove={pointerMove}
    >
      {showOverviewLabel && showItemsLabel && (
        <Button
          ref={toggle}
          className="metro-semantic-zoom-toggle"
          aria-pressed={zoomedOut}
          disabled={locked}
          onClick={(event) => change(!zoomedOut, { x: event.clientX, y: event.clientY })}
        >
          <Icon name="grid" />
          {zoomedOut ? showItemsLabel : showOverviewLabel}
        </Button>
      )}
      <div ref={stage} className="metro-semantic-zoom-stage">
        <div
          ref={itemView}
          hidden={zoomedOut && leaving !== "items"}
          inert={zoomedOut}
          className="metro-semantic-zoom-view metro-semantic-zoom-items"
        >
          {children}
        </div>
        <div
          ref={groupView}
          hidden={!zoomedOut && leaving !== "overview"}
          inert={!zoomedOut}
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
            aria-hidden="true"
            title={zoomOutLabel}
            data-state={showZoomButton ? "visible" : "hidden"}
            hidden={!zoomButtonPresent}
            inert={!showZoomButton}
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
