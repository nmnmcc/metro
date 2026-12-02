import { useEvent } from "@nmnmcc/metro-core";
import { useEffect } from "react";

/** Host services an app can call instead of building its own. */
export interface HostServices {
  share?: (data: ShareData) => Promise<void>;
  print?: () => void;
  search?: () => void;
  settings?: () => void;
  help?: () => void;
}

/**
 * The services the browser gives: Web Share (`navigator.share`) when available, and printing. Prefer the host's
 * standard steps for sharing and printing.
 */
export function browserHost(): HostServices {
  if (typeof window === "undefined") return {};
  return {
    ...(typeof navigator.share === "function" ? { share: (data: ShareData) => navigator.share(data) } : {}),
    print: () => window.print(),
  };
}

/**
 * Calls `refresh` when the app resumes: the page becomes visible again or is restored from the back/forward cache.
 * Return users to where they were first, then refresh.
 */
export function useResume(refresh: () => void): void {
  const notify = useEvent(refresh);
  useEffect(() => {
    let refreshed = false;
    const pause = (): void => {
      refreshed = false;
    };
    const resume = (): void => {
      if (refreshed || document.visibilityState !== "visible") return;
      refreshed = true;
      notify();
    };
    const visible = (): void => {
      if (document.visibilityState === "visible") resume();
      else pause();
    };
    const show = (event: PageTransitionEvent): void => {
      if (event.persisted) resume();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", show);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", show);
    };
  }, [notify]);
}

/** A notification published through the host (system notification center). */
export interface HostNotice {
  /** Repeated updates share a group and replace each other. */
  group: string;
  title: string;
  body: string;
  /** Content to open when the user activates the notification. */
  href: string;
  expiresAt: number;
  /** App logo shown with the notification. */
  icon?: string;
  /** Large image shown with the text, from the toast's image. */
  image?: string;
  /** Launch arguments of the toast, returned when the user opens the notification. */
  launch?: string;
  /** Plays no system sound (a `silent` toast). */
  silent?: boolean;
  /** Keeps the notification until the user acts (a `long` toast). */
  requireInteraction?: boolean;
}

/** Publishes and clears host notices, such as system notifications through a service worker. */
export interface HostNotificationAdapter {
  publish: (notice: HostNotice) => void | Promise<void>;
  clear: (group: string) => void | Promise<void>;
}

/** Publishes a notice, or clears its group when it is already out of date. */
export async function publishHostNotice(
  adapter: HostNotificationAdapter,
  notice: HostNotice,
  now: number = Date.now(),
): Promise<void> {
  if (notice.expiresAt <= now) await adapter.clear(notice.group);
  else await adapter.publish(notice);
}

/** Shows and hides the host's start screen. */
export interface HostStartAdapter {
  show: (brand: { color: string; mark: string }) => void;
  ready: () => void;
}

/** Shows the host's start (splash) screen with the brand color and mark until the UI is ready. */
export function useHostStart(
  adapter: HostStartAdapter | undefined,
  brand: { color: string; mark: string },
  ready: boolean,
): void {
  const { color, mark } = brand;
  useEffect(() => {
    if (!adapter) return;
    if (ready) adapter.ready();
    else adapter.show({ color, mark });
  }, [adapter, color, mark, ready]);
}

/** Notification permission as the Notifications API reports it, or `unsupported`. */
export type NotificationPermissionState = NotificationPermission | "unsupported";

/** The current notification permission. */
export function notificationPermission(): NotificationPermissionState {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

/**
 * Asks for notification permission. Browsers only show the prompt during a user gesture, so call it from
 * a click (for example the Settings charm's Permissions pane). Resolves to the resulting permission.
 */
export function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof Notification === "undefined") return Promise.resolve("unsupported");
  if (Notification.permission !== "default") return Promise.resolve(Notification.permission);
  return Notification.requestPermission();
}

/**
 * Use a service worker to show host notices as system notifications. `showNotification` and `getNotifications` let
 * the notices last and work while the page is in the background. If no registration is passed, use the active
 * worker. A worker and permission are both needed. Clicking a notice sends `notificationclick` to the worker with
 * `{ href, launch, expiresAt }` in `notification.data`.
 */
export function browserNotificationAdapter(registration?: ServiceWorkerRegistration): HostNotificationAdapter {
  const resolve = async (): Promise<ServiceWorkerRegistration | undefined> =>
    registration ??
    (typeof navigator !== "undefined" && "serviceWorker" in navigator
      ? await navigator.serviceWorker.getRegistration()
      : undefined);
  return {
    publish: async (notice) => {
      if (notificationPermission() !== "granted") return;
      const worker = await resolve();
      await worker?.showNotification(notice.title, {
        body: notice.body,
        tag: notice.group,
        data: { href: notice.href, expiresAt: notice.expiresAt, launch: notice.launch },
        ...(notice.icon === undefined ? {} : { icon: notice.icon }),
        ...(notice.image === undefined ? {} : { image: notice.image }),
        ...(notice.silent === undefined ? {} : { silent: notice.silent }),
        ...(notice.requireInteraction === undefined ? {} : { requireInteraction: notice.requireInteraction }),
      });
    },
    clear: async (group) => {
      const worker = await resolve();
      const notices = (await worker?.getNotifications({ tag: group })) ?? [];
      for (const notice of notices) notice.close();
    },
  };
}

/**
 * Shows a count or a dot on the app's icon (Badging API), or clears it with `0`/`null`. A no-op where the
 * host has no badge.
 */
export async function setAppBadge(count: number | null): Promise<void> {
  if (typeof navigator === "undefined") return;
  try {
    if (count === null || count === 0) {
      if ("clearAppBadge" in navigator) await navigator.clearAppBadge();
    } else if ("setAppBadge" in navigator) await navigator.setAppBadge(count);
  } catch {
    // Badges are best effort: installed web apps only, and the user may turn them off.
  }
}

/** Clears a notice's group when it expires, so out-of-date notifications are removed promptly. */
export function watchNoticeExpiry(
  adapter: HostNotificationAdapter,
  notice: HostNotice,
  onError: (error: unknown) => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active = true;

  function expire(): void {
    const delay = notice.expiresAt - Date.now();
    if (delay <= 0) {
      void Promise.resolve()
        .then(() => (active ? adapter.clear(notice.group) : undefined))
        .catch(onError);
    } else {
      timer = setTimeout(expire, Math.min(delay, 2_147_483_647));
    }
  }

  expire();
  return () => {
    active = false;
    clearTimeout(timer);
  };
}
