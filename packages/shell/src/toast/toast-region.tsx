import { Icon, classes, mergeRefs, useMetroDirection, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, durations, startMotion } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentPropsWithRef, PointerEvent, ReactElement } from "react";

import { ShellContext, useToasts } from "../charms-bar/shell-provider.js";
import { phoneToastText, toastAnnouncement, toastLines } from "./model.js";
import { phoneToastDuration, toastDurations } from "./queue.js";
import type { ToastEntry, ToastQueue } from "./queue.js";

/** Props of `ToastRegion`. */
export interface ToastRegionProps extends Omit<ComponentPropsWithRef<"section">, "children"> {
  /** The queue to show; defaults to the ShellProvider's (see `useToasts`). */
  queue?: ToastQueue;
  /** Name that assistive technology reads for the region. The default is "Notifications". */
  label?: string;
  /** Accessible name of each toast's close button. The default is "Close". */
  closeLabel?: string;
  /** App name and small logo shown on each toast; default to the ShellProvider's. */
  appName?: string;
  /** URL of the app's small logo. */
  appIcon?: string;
}

/** Travel (CSS px) toward the end edge after which a released toast is dismissed. */
const SWIPE_DISMISS = 64;
/** Travel after which a press becomes a swipe instead of a tap. */
const SWIPE_SLOP = 10;
const EXIT = 300;

interface ToastViewProps {
  entry: ToastEntry;
  queue: ToastQueue;
  phone: boolean;
  closeLabel: string;
  appName: string | undefined;
  appIcon: string | undefined;
  animateEnter: boolean;
}

/** The entries last seen by the live region and the toasts it announces. */
interface Announced {
  readonly entries: readonly ToastEntry[];
  readonly visible: ReadonlySet<string>;
  readonly announcement: readonly ToastEntry[];
}

interface Swipe {
  id: number;
  x: number;
  y: number;
  dx: number;
  origin: number;
  top: number;
  swiping: boolean;
}

function ToastView({ entry, queue, phone, closeLabel, appName, appIcon, animateEnter }: ToastViewProps): ReactElement {
  const { toast, phase } = entry;
  const { content } = toast;
  const element = useRef<HTMLDivElement>(null);
  const drag = useRef<Swipe | null>(null);
  const [offset, setOffset] = useState<string | null>(null);
  const dragging = offset !== null;
  const [swiped, setSwiped] = useState(false);
  const suppressClick = useRef(false);
  const interaction = useRef({ hovering: false, focused: false });
  const animation = useRef<MotionPlayback | null>(null);
  const restOffset = useRef<string | null>(null);
  const entered = useRef(false);

  const updateTimeout = (): void => {
    if (interaction.current.hovering || interaction.current.focused || drag.current?.swiping) queue.pause(toast);
    else queue.resume(toast);
  };

  const sign = useMetroDirection() === "rtl" ? -1 : 1;
  const swipeOffset = (swipe: Swipe): string => `${(swipe.dx + swipe.origin) * sign}px ${swipe.top}px`;
  useLayoutEffect(
    () => () => {
      animation.current?.cancel();
      if (interaction.current.hovering || interaction.current.focused || drag.current?.swiping) queue.resume(toast);
    },
    [queue, toast],
  );
  useLayoutEffect(() => {
    const node = element.current;
    if (!node || (dragging && phase === "visible")) return;
    const leaving = phase === "leaving";
    const entering = !entered.current && animateEnter;
    if (!animateEnter && !entered.current) {
      entered.current = true;
      if (leaving) {
        queue.finishExit?.(toast);
        return;
      }
    }
    if (!leaving && !entering && !restOffset.current) return;
    const desktopEdge = sign === 1 ? "calc(100% + 1.25rem) 0" : "calc(-100% - 1.25rem) 0";
    const offscreen = phone ? (swiped ? `${100 * sign}% 0` : "0 -100%") : desktopEdge;
    const resting = dragging ? getComputedStyle(node).translate : (restOffset.current ?? "0 0");
    const initial = entering && !leaving ? offscreen : resting;
    const playback = startMotion(node, [{ translate: initial }, { translate: leaving ? offscreen : "0 0" }], {
      duration: leaving ? EXIT : durations.standard,
      easing: leaving ? curves.accelerate : curves.decelerate,
      fill: leaving ? "forwards" : "none",
    });
    restOffset.current = null;
    animation.current = playback;
    if (leaving) drag.current = null;
    void (async () => {
      if (!(await playback.finished) || animation.current !== playback) return;
      if (leaving) queue.finishExit?.(toast);
      else entered.current = true;
    })();
  }, [animateEnter, dragging, phase, phone, queue, sign, swiped, toast]);

  const down = (event: PointerEvent<HTMLDivElement>): void => {
    if (!event.isPrimary || event.button !== 0 || phase === "leaving" || drag.current) return;
    suppressClick.current = false;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dx: 0,
      origin: 0,
      top: 0,
      swiping: false,
    };
  };
  const move = (event: PointerEvent<HTMLDivElement>): void => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    current.dx = Math.max(0, (event.clientX - current.x) * sign);
    if (!current.swiping && current.dx > Math.max(SWIPE_SLOP, Math.abs(event.clientY - current.y))) {
      current.swiping = true;
      const moving = event.currentTarget.getBoundingClientRect();
      animation.current?.cancel();
      entered.current = true;
      const base = event.currentTarget.getBoundingClientRect();
      current.origin = Math.max(0, (moving.left - base.left) * sign);
      current.top = moving.top - base.top;
      event.currentTarget.setPointerCapture(event.pointerId);
      updateTimeout();
    }
    if (current.swiping) setOffset(swipeOffset(current));
  };
  const endSwipe = (event: PointerEvent<HTMLDivElement>, commit: boolean): void => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (!current.swiping) return;
    suppressClick.current = true;
    restOffset.current = swipeOffset(current);
    setOffset(null);
    if (commit && (event.clientX - current.x) * sign >= SWIPE_DISMISS) {
      setSwiped(true);
      queue.dismiss(toast);
    } else updateTimeout();
  };
  const lines = toastLines(content);
  const phoneText = phoneToastText(content);
  const dragStyle: MetroStyle | undefined = offset ? { "--metro-toast-offset": offset } : undefined;

  return (
    <div
      ref={element}
      lang={content.lang}
      data-phase={phase}
      style={dragStyle}
      inert={phase === "leaving"}
      className="metro-toast"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(event) => endSwipe(event, true)}
      onPointerCancel={(event) => endSwipe(event, false)}
      onLostPointerCapture={(event) => endSwipe(event, false)}
      onPointerEnter={(event) => {
        if (event.pointerType === "touch") return;
        interaction.current.hovering = true;
        updateTimeout();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "touch") return;
        if (drag.current?.id === event.pointerId && !drag.current.swiping) drag.current = null;
        interaction.current.hovering = false;
        updateTimeout();
      }}
      onFocus={() => {
        interaction.current.focused = true;
        updateTimeout();
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        interaction.current.focused = false;
        updateTimeout();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        queue.dismiss(toast);
      }}
    >
      <button
        type="button"
        className="metro-toast-body"
        onClick={(event) => {
          if (suppressClick.current && event.detail !== 0) {
            suppressClick.current = false;
            event.preventDefault();
            return;
          }
          queue.activate(toast);
        }}
      >
        {phone ? (
          <>
            {appIcon && <img src={appIcon} alt="" className="metro-toast-icon" />}
            <span className="metro-toast-line">
              <strong className="metro-toast-title">{phoneText.title}</strong>
              {phoneText.text && <span className="metro-toast-text"> {phoneText.text}</span>}
            </span>
          </>
        ) : (
          <>
            {content.image && <img src={content.image.src} alt={content.image.alt} className="metro-toast-image" />}
            <span className="metro-toast-lines">
              {lines.map((line) => (
                <span
                  key={line.part}
                  className={classes("metro-toast-text", line.emphasis && "metro-toast-title")}
                  style={{ WebkitLineClamp: line.lines }}
                >
                  {line.text}
                </span>
              ))}
            </span>
            {appIcon && <img src={appIcon} alt={appName ?? ""} className="metro-toast-logo" />}
          </>
        )}
      </button>
      {!phone && (
        <button
          type="button"
          className="metro-toast-close"
          aria-label={closeLabel}
          onClick={() => queue.dismiss(toast)}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}

/**
 * On desktop, toasts slide in from the end edge at the top end corner. Up to three stack. Each can show its image,
 * up to three lines, and the app logo. Tap to open it. Close it with the close button or a swipe toward the end
 * edge. On phone, one toast at a time slides down across the top, with an app icon, bold title, and one line of
 * text. A toast stays while the pointer or focus is on it. An ARIA live region announces new toasts.
 */
export function ToastRegion({
  queue: queueProp,
  label = "Notifications",
  closeLabel = "Close",
  appName,
  appIcon,
  className,
  ref,
  onFocus,
  onBlur,
  ...props
}: ToastRegionProps): ReactElement {
  const shell = useContext(ShellContext);
  const contextQueue = useToasts();
  const queue = queueProp ?? contextQueue;
  const phone = useMetroPlatform() === "phone";
  const snapshot = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const [initialToasts] = useState(() => new Set(snapshot.entries.map(({ toast }) => toast.id)));
  const region = useRef<HTMLElement>(null);
  const regionRef = useMemo(() => mergeRefs(region, ref), [ref]);
  const focus = useRef<{ current: HTMLElement; previous: HTMLElement | null } | null>(null);
  const [announced, setAnnounced] = useState<Announced>(() => ({
    entries: [],
    visible: new Set(),
    announcement: [],
  }));

  useLayoutEffect(() => {
    queue.configure({
      capacity: phone ? 1 : 3,
      durations: phone ? { short: phoneToastDuration, long: phoneToastDuration } : toastDurations,
      exitDuration: queue.finishExit ? EXIT + 1000 : EXIT,
    });
  }, [queue, phone]);

  const { entries } = snapshot;
  // The live region names only the toasts that just appeared.
  if (announced.entries !== entries) {
    const visible = entries.filter((entry) => entry.phase === "visible");
    const additions = visible.filter(({ toast }) => !announced.visible.has(toast.id));
    setAnnounced({
      entries,
      visible: new Set(visible.map(({ toast }) => toast.id)),
      announcement: additions.length > 0 ? additions : announced.announcement,
    });
  }
  const { announcement } = announced;

  // The region is a manual popover in the top layer; a toast that arrives while a modal dialog is open
  // brings it back to the front.
  const count = entries.length;
  const newestId = entries.findLast(({ phase }) => phase === "visible")?.toast.id;
  useLayoutEffect(() => {
    const element = region.current;
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (count > 0) {
      if (shown && newestId && element.ownerDocument.querySelector("dialog:modal")) element.hidePopover();
      if (!element.matches(":popover-open")) element.showPopover();
    } else if (shown) element.hidePopover();
  }, [count, newestId]);

  useLayoutEffect(() => {
    const tracked = focus.current;
    const element = region.current;
    if (!tracked || !element) return;
    const document = element.ownerDocument;
    const active = document.activeElement;
    if (element.contains(tracked.current) && !tracked.current.closest("[inert]")) return;
    focus.current = null;
    if (active !== document.body && active !== tracked.current) return;
    tracked.previous?.focus({ preventScroll: true });
  });

  return (
    <>
      <output className="metro-visually-hidden">
        {announcement.map(({ toast }, index) => (
          <span key={toast.id} lang={toast.content.lang}>
            {index > 0 && ". "}
            {toastAnnouncement(toast.content)}
          </span>
        ))}
      </output>
      <section
        {...props}
        ref={regionRef}
        popover="manual"
        aria-label={label}
        data-platform={phone ? "phone" : "desktop"}
        className={classes("metro-toast-region", className)}
        onFocus={(event) => {
          if (event.target instanceof HTMLElement) {
            const previous = event.relatedTarget;
            const origin = event.currentTarget.contains(previous) ? focus.current?.previous : previous;
            focus.current = { current: event.target, previous: origin instanceof HTMLElement ? origin : null };
          }
          onFocus?.(event);
        }}
        onBlur={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget) &&
            !event.target.closest("[inert]") &&
            event.currentTarget.contains(event.target)
          ) {
            focus.current = null;
          }
          onBlur?.(event);
        }}
      >
        {snapshot.entries.map((entry) => (
          <ToastView
            key={entry.toast.id}
            entry={entry}
            animateEnter={!initialToasts.has(entry.toast.id)}
            queue={queue}
            phone={phone}
            closeLabel={closeLabel}
            appName={appName ?? shell?.appName}
            appIcon={appIcon ?? shell?.appIcon}
          />
        ))}
      </section>
    </>
  );
}
