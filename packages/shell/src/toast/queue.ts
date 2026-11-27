import type { HostNotice, HostNotificationAdapter } from "../host/host.js";
import { parseToastContent } from "./model.js";
import type { ToastContent } from "./model.js";

/** Why a toast left the screen without being activated. */
export type ToastDismissReason = "user-canceled" | "application-hidden" | "timed-out";

export interface ToastOptions {
  /** A toast with the same tag and group replaces the queued or visible one (repeated updates, METRO.md §9.2). */
  readonly tag?: string;
  readonly group?: string;
  /** Time (ms since the epoch) after which the toast is no longer shown. */
  readonly expiresAt?: number;
  /** The user tapped or clicked the toast; receives its `launch` arguments. */
  readonly onActivate?: (launch: string, toast: Toast) => void;
  /** The toast left the screen without activation. */
  readonly onDismiss?: (reason: ToastDismissReason, toast: Toast) => void;
}

/** A toast in the queue. */
export interface Toast extends ToastOptions {
  readonly id: string;
  readonly content: ToastContent;
}

/** A toast on screen. `leaving` toasts are playing their exit motion. */
export interface ToastEntry {
  readonly toast: Toast;
  readonly phase: "visible" | "leaving";
}

export interface ToastSnapshot {
  readonly entries: readonly ToastEntry[];
  readonly queued: number;
  /** Time until which pop-ups are hidden ("Hide notifications for 1 hour"), or `null`. */
  readonly mutedUntil: number | null;
}

/** Scheduling primitives, injectable for deterministic tests. */
export interface ToastClock {
  now: () => number;
  setTimeout: (callback: () => void, ms: number) => number;
  clearTimeout: (handle: number) => void;
}

export interface ToastQueueOptions {
  /** Toasts shown at once. Windows 8 stacks up to three; Windows Phone shows one at a time. */
  capacity?: number;
  /** Display time in ms for `short` and `long` toasts (Windows 8: about 7 s and 25 s). */
  durations?: { short: number; long: number };
  /** Exit motion length before a dismissed toast is removed. */
  exitDuration?: number;
  clock?: ToastClock;
  /** Called for every activation, after the toast's own `onActivate` (app launch with arguments). */
  onActivate?: (launch: string, toast: Toast) => void;
  /**
   * Publishes toasts as system notifications while `background()` is true (by default: the page is hidden),
   * so they reach the user like toasts from a suspended app.
   */
  system?: HostNotificationAdapter;
  background?: () => boolean;
}

/** Shows toasts in order, times them out and reports activation. */
export interface ToastQueue {
  show: (content: ToastContent, options?: ToastOptions) => Toast;
  /** Removes a toast without user action. */
  hide: (toast: Toast | string) => void;
  /** The user closed or swiped away the toast. */
  dismiss: (toast: Toast | string) => void;
  /** Removes a leaving toast once its renderer completes the exit. */
  finishExit?: (toast: Toast | string) => void;
  /** The user tapped the toast: reports its launch arguments and removes it. */
  activate: (toast: Toast | string) => void;
  /** Holds the timeout while the pointer or focus is on the toast. */
  pause: (toast: Toast | string) => void;
  resume: (toast: Toast | string) => void;
  /** Hides pop-ups until `until` (ms since the epoch); `null` turns notifications back on. */
  mute: (until: number | null) => void;
  configure: (options: Pick<ToastQueueOptions, "capacity" | "durations" | "exitDuration">) => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => ToastSnapshot;
}

/** Windows 8 toast durations: short ≈ 7 s, long ≈ 25 s. */
export const toastDurations: { readonly short: number; readonly long: number } = { short: 7_000, long: 25_000 };
/** Phone toasts stay for about 10 s. */
export const phoneToastDuration = 10_000;

const systemClock: ToastClock = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  clearTimeout: (handle) => window.clearTimeout(handle),
};

/** The system notification for a toast shown while the app is in the background. */
export function toastNotice(toast: Toast, now: number): HostNotice {
  const { content } = toast;
  return {
    group: toast.group ?? toast.tag ?? toast.id,
    title: content.title,
    body: [content.body, content.detail].filter(Boolean).join("\n"),
    href: "",
    expiresAt: toast.expiresAt ?? now + 24 * 60 * 60 * 1000,
    ...(content.image ? { image: content.image.src } : {}),
    ...(content.launch === undefined ? {} : { launch: content.launch }),
    ...(content.silent ? { silent: true } : {}),
    ...(content.duration === "long" ? { requireInteraction: true } : {}),
  };
}

const pageHidden = (): boolean => "document" in globalThis && document.visibilityState === "hidden";

/** Creates a toast queue for the toast host. */
export function createToastQueue(options: ToastQueueOptions = {}): ToastQueue {
  const prefix = `metro-toast-${Math.random().toString(36).slice(2, 8)}`;
  let sequence = 0;
  const clock = options.clock ?? systemClock;
  let capacity = options.capacity ?? 3;
  let durations = options.durations ?? toastDurations;
  let exitDuration = options.exitDuration ?? 0;
  let entries: ToastEntry[] = [];
  let queue: Toast[] = [];
  let mutedUntil: number | null = null;
  const timers = new Map<string, { handle: number; remaining: number; started: number; paused: boolean }>();
  const exits = new Map<string, number>();
  const listeners = new Set<() => void>();
  let snapshot: ToastSnapshot = { entries, queued: 0, mutedUntil };

  const emit = (): void => {
    snapshot = { entries, queued: queue.length, mutedUntil };
    for (const listener of listeners) listener();
  };
  const find = (toast: Toast | string): string => (typeof toast === "string" ? toast : toast.id);
  const muted = (): boolean => mutedUntil !== null && clock.now() < mutedUntil;
  const expired = (toast: Toast): boolean => toast.expiresAt !== undefined && toast.expiresAt <= clock.now();

  const startTimer = (id: string, remaining: number): void => {
    const handle = clock.setTimeout(() => leave(id, "timed-out"), remaining);
    timers.set(id, { handle, remaining, started: clock.now(), paused: false });
  };
  const stopTimer = (id: string): void => {
    const timer = timers.get(id);
    if (timer) clock.clearTimeout(timer.handle);
    timers.delete(id);
  };

  const promote = (): void => {
    queue = queue.filter((toast) => !expired(toast));
    for (;;) {
      const [next] = queue;
      if (!next || muted() || entries.filter((entry) => entry.phase === "visible").length >= capacity) break;
      queue = queue.slice(1);
      entries = entries.concat({ toast: next, phase: "visible" });
      startTimer(next.id, durations[next.content.duration ?? "short"]);
    }
  };

  const remove = (id: string): void => {
    const handle = exits.get(id);
    if (handle !== undefined) clock.clearTimeout(handle);
    exits.delete(id);
    if (!entries.some((entry) => entry.toast.id === id && entry.phase === "leaving")) return;
    entries = entries.filter((entry) => entry.toast.id !== id);
    promote();
    emit();
  };

  function leave(id: string, reason: ToastDismissReason | "activated"): void {
    const entry = entries.find((item) => item.toast.id === id && item.phase === "visible");
    stopTimer(id);
    if (!entry) {
      const queued = queue.find((toast) => toast.id === id);
      if (queued && reason !== "activated") {
        queue = queue.filter((toast) => toast !== queued);
        emit();
        queued.onDismiss?.(reason, queued);
      }
      return;
    }
    entries = entries.map((item) => (item === entry ? { ...item, phase: "leaving" } : item));
    if (exitDuration > 0)
      exits.set(
        id,
        clock.setTimeout(() => remove(id), exitDuration),
      );
    else entries = entries.filter((item) => item.toast.id !== id);
    promote();
    emit();
    const { toast } = entry;
    if (reason === "activated") {
      const launch = toast.content.launch ?? "";
      toast.onActivate?.(launch, toast);
      options.onActivate?.(launch, toast);
    } else toast.onDismiss?.(reason, toast);
  }

  return {
    finishExit: (toast) => remove(find(toast)),
    show(content, toastOptions = {}) {
      sequence += 1;
      const toast: Toast = { ...toastOptions, id: `${prefix}-${sequence}`, content: parseToastContent(content) };
      if (expired(toast) || muted()) return toast;
      if (options.system && (options.background ?? pageHidden)()) {
        void Promise.resolve(options.system.publish(toastNotice(toast, clock.now()))).catch(() => {
          // The system declined (no permission or no service worker): the toast is dropped like a muted one.
        });
        return toast;
      }
      const same = (other: Toast): boolean =>
        toast.tag !== undefined && other.tag === toast.tag && other.group === toast.group;
      const replaced = entries.find((entry) => entry.phase === "visible" && same(entry.toast));
      if (replaced) {
        stopTimer(replaced.toast.id);
        entries = entries.map((entry) => (entry === replaced ? { toast, phase: "visible" } : entry));
        startTimer(toast.id, durations[toast.content.duration ?? "short"]);
      } else if (queue.some(same)) queue = queue.map((other) => (same(other) ? toast : other));
      else queue = [...queue, toast];
      promote();
      emit();
      return toast;
    },
    hide: (toast) => leave(find(toast), "application-hidden"),
    dismiss: (toast) => leave(find(toast), "user-canceled"),
    activate: (toast) => leave(find(toast), "activated"),
    pause(toast) {
      const timer = timers.get(find(toast));
      if (!timer || timer.paused) return;
      clock.clearTimeout(timer.handle);
      timer.remaining = Math.max(0, timer.remaining - (clock.now() - timer.started));
      timer.paused = true;
    },
    resume(toast) {
      const id = find(toast);
      const timer = timers.get(id);
      if (!timer?.paused) return;
      startTimer(id, Math.max(timer.remaining, 1_000));
    },
    mute(until) {
      mutedUntil = until;
      if (until !== null) {
        for (const entry of entries) if (entry.phase === "visible") leave(entry.toast.id, "application-hidden");
        const dropped = queue;
        queue = [];
        for (const toast of dropped) toast.onDismiss?.("application-hidden", toast);
        clock.setTimeout(
          () => {
            if (mutedUntil === until) {
              mutedUntil = null;
              emit();
            }
          },
          Math.max(0, until - clock.now()),
        );
      }
      promote();
      emit();
    },
    configure(next) {
      if (next.capacity !== undefined) capacity = next.capacity;
      if (next.durations !== undefined) durations = next.durations;
      if (next.exitDuration !== undefined) exitDuration = next.exitDuration;
      promote();
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
  };
}
