import { Icon, classes, useMetroDirection, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, durations, startMotion } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentPropsWithRef, PointerEvent, ReactElement } from "react";
import { ShellContext, useToasts } from "../charms-bar/shell-provider.js";
import { phoneToastText, toastAnnouncement, toastLines } from "./model.js";
import { phoneToastDuration, toastDurations } from "./queue.js";
import type { ToastEntry, ToastQueue } from "./queue.js";

export interface ToastRegionProps extends Omit<ComponentPropsWithRef<"section">, "children"> {
  /** The queue to show; defaults to the ShellProvider's (see `useToasts`). */
  queue?: ToastQueue;
  /** Accessible name of the region. Defaults to "Notifications". */
  label?: string;
  /** Accessible name of each toast's close button. Defaults to "Close". */
  closeLabel?: string;
  /** App name and small logo shown on each toast; default to the ShellProvider's. */
  appName?: string;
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

function ToastView({ entry, queue, phone, closeLabel, appName, appIcon, animateEnter }: ToastViewProps): ReactElement {
  const { toast, phase } = entry;
  const { content } = toast;
  const element = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; dx: number; origin: number; swiping: boolean } | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [swiped, setSwiped] = useState(false);
  const suppressClick = useRef(false);
  const animation = useRef<MotionPlayback | null>(null);
  const restOffset = useRef(0);
  const entered = useRef(false);

  const sign = useMetroDirection() === "rtl" ? -1 : 1;
  useLayoutEffect(() => () => animation.current?.cancel(), []);
  useLayoutEffect(() => {
    const node = element.current;
    if (!node || dragging) return;
    const leaving = phase === "leaving";
    const entering = !entered.current && animateEnter;
    entered.current = true;
    if (!leaving && !entering && !restOffset.current) return;
    const desktopEdge = sign === 1 ? "calc(100% + 1.25rem) 0" : "calc(-100% - 1.25rem) 0";
    const offscreen = phone ? (swiped ? `${100 * sign}% 0` : "0 -100%") : desktopEdge;
    const resting = `${restOffset.current * sign}px 0`;
    const initial = entering && !leaving ? offscreen : resting;
    const playback = startMotion(node, [{ translate: initial }, { translate: leaving ? offscreen : "0 0" }], {
      duration: leaving ? EXIT : durations.standard,
      easing: leaving ? curves.accelerate : curves.decelerate,
      fill: leaving ? "forwards" : "none",
    });
    restOffset.current = 0;
    animation.current?.cancel();
    animation.current = playback;
    if (leaving)
      void (async () => {
        if ((await playback.finished) && animation.current === playback) queue.finishExit?.(toast);
      })();
  }, [animateEnter, dragging, phase, phone, queue, sign, swiped, toast]);

  const down = (event: PointerEvent<HTMLDivElement>): void => {
    if (!event.isPrimary || event.button !== 0 || phase === "leaving") return;
    suppressClick.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, dx: 0, origin: 0, swiping: false };
  };
  const move = (event: PointerEvent<HTMLDivElement>): void => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    current.dx = Math.max(0, (event.clientX - current.x) * sign);
    if (!current.swiping && current.dx > SWIPE_SLOP) {
      current.swiping = true;
      const left = event.currentTarget.getBoundingClientRect().left;
      animation.current?.cancel();
      current.origin = Math.max(0, (left - event.currentTarget.getBoundingClientRect().left) * sign);
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
      queue.pause(toast);
    }
    if (current.swiping) setOffset(current.dx + current.origin);
  };
  const up = (event: PointerEvent<HTMLDivElement>): void => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (!current.swiping) return;
    suppressClick.current = true;
    restOffset.current = current.dx + current.origin;
    setDragging(false);
    setOffset(0);
    if (current.dx >= SWIPE_DISMISS) {
      setSwiped(true);
      queue.dismiss(toast);
    } else {
      queue.resume(toast);
    }
  };
  const lines = toastLines(content);
  const phoneText = phoneToastText(content);
  const dragStyle: MetroStyle | undefined = offset > 0 ? { "--metro-toast-offset": `${offset * sign}px 0` } : undefined;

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
      onPointerUp={up}
      onPointerCancel={() => {
        if (drag.current?.swiping) {
          restOffset.current = drag.current.dx + drag.current.origin;
          queue.resume(toast);
        }
        drag.current = null;
        setDragging(false);
        setOffset(0);
      }}
      onPointerEnter={() => queue.pause(toast)}
      onPointerLeave={(event) => {
        if (!drag.current && event.pointerType === "mouse") queue.resume(toast);
      }}
      onFocus={() => queue.pause(toast)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) queue.resume(toast);
      }}
    >
      <button
        type="button"
        className="metro-toast-body"
        onClick={(event) => {
          if (suppressClick.current) {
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
 * Where toasts appear. On desktop they slide in from the end edge at the top-end corner, up to three stacked,
 * with their image, up to three lines and the app logo; a tap activates, the close button or a swipe toward the
 * end edge dismisses. On phones one toast at a time slides down across the top: app icon, bold title and text
 * on one line. Toasts stay while pointed at or focused, and each new one is announced politely.
 */
export function ToastRegion({
  queue: queueProp,
  label = "Notifications",
  closeLabel = "Close",
  appName,
  appIcon,
  className,
  ...props
}: ToastRegionProps): ReactElement {
  const shell = useContext(ShellContext);
  const contextQueue = useToasts();
  const queue = queueProp ?? contextQueue;
  const phone = useMetroPlatform() === "phone";
  const snapshot = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const [initialToasts] = useState(() => new Set(snapshot.entries.map(({ toast }) => toast.id)));
  const region = useRef<HTMLElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const announced = useRef<string | null>(null);

  useEffect(() => {
    queue.configure({
      capacity: phone ? 1 : 3,
      durations: phone ? { short: phoneToastDuration, long: phoneToastDuration } : toastDurations,
      exitDuration: queue.finishExit ? EXIT + 1000 : EXIT,
    });
  }, [queue, phone]);

  const visible = snapshot.entries.filter((entry) => entry.phase === "visible");
  const newest = visible.at(-1);
  useEffect(() => {
    if (!newest || announced.current === newest.toast.id) return;
    announced.current = newest.toast.id;
    setAnnouncement(toastAnnouncement(newest.toast.content));
  }, [newest]);

  // The region is a manual popover in the top layer; a toast that arrives while a modal dialog is open
  // brings it back to the front.
  const count = snapshot.entries.length;
  const newestId = newest?.toast.id;
  useLayoutEffect(() => {
    const element = region.current;
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (count > 0) {
      if (shown && newestId && document.querySelector("dialog:modal")) element.hidePopover();
      if (!element.matches(":popover-open")) element.showPopover();
    } else if (shown) element.hidePopover();
  }, [count, newestId]);

  return (
    <>
      <output className="metro-visually-hidden">{announcement}</output>
      <section
        {...props}
        ref={region}
        popover="manual"
        aria-label={label}
        data-platform={phone ? "phone" : "desktop"}
        className={classes("metro-toast-region", className)}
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
