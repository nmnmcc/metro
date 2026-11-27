import { useEffect } from "react";

export interface HostServices {
  share?: (data: ShareData) => Promise<void>;
  print?: () => void;
  search?: () => void;
  settings?: () => void;
  help?: () => void;
}

export function browserHost(): HostServices {
  if (typeof window === "undefined") return {};
  return {
    ...(typeof navigator.share === "function" ? { share: (data: ShareData) => navigator.share(data) } : {}),
    print: () => window.print(),
  };
}

export function useResume(refresh: () => void): void {
  useEffect(() => {
    const visible = (): void => {
      if (document.visibilityState === "visible") refresh();
    };
    const show = (event: PageTransitionEvent): void => {
      if (event.persisted) refresh();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", show);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", show);
    };
  }, [refresh]);
}

export interface LaunchTile {
  title: string;
  image: string;
  href: string;
  shape: "square" | "wide";
  summary?: string;
}

export interface LiveTile extends LaunchTile {
  shape: "wide";
  updatedAt: number;
  expiresAt: number;
  private?: boolean;
}

export function resolveLaunchTile(
  fallback: LaunchTile,
  live: LiveTile | undefined,
  options: {
    enabled: boolean;
    publicSurface: boolean;
    now?: number;
  },
): LaunchTile {
  const now = options.now ?? Date.now();
  const week = 7 * 24 * 60 * 60 * 1000;
  return options.enabled &&
    live &&
    live.updatedAt <= now &&
    now - live.updatedAt <= week &&
    live.expiresAt > now &&
    !(options.publicSurface && live.private)
    ? live
    : fallback;
}

export interface HostNotice {
  group: string;
  title: string;
  body: string;
  href: string;
  expiresAt: number;
}

export interface HostNotificationAdapter {
  publish: (notice: HostNotice) => void | Promise<void>;
  clear: (group: string) => void | Promise<void>;
}

export async function publishHostNotice(
  adapter: HostNotificationAdapter,
  notice: HostNotice,
  now: number = Date.now(),
): Promise<void> {
  if (notice.expiresAt <= now) await adapter.clear(notice.group);
  else await adapter.publish(notice);
}

export interface HostStartAdapter {
  show: (brand: { color: string; mark: string }) => void;
  ready: () => void;
}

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

export function browserNotificationAdapter(registration: ServiceWorkerRegistration): HostNotificationAdapter {
  return {
    publish: (notice) =>
      registration.showNotification(notice.title, {
        body: notice.body,
        tag: notice.group,
        data: { href: notice.href, expiresAt: notice.expiresAt },
      }),
    clear: async (group) => {
      const notices = await registration.getNotifications({ tag: group });
      for (const notice of notices) notice.close();
    },
  };
}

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
