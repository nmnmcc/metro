import { afterEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import {
  browserNotificationAdapter,
  notificationPermission,
  publishHostNotice,
  requestNotificationPermission,
  setAppBadge,
  watchNoticeExpiry,
} from "./host.js";
import type { HostNotice, HostNotificationAdapter } from "./host.js";

const day = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 27);
const notice: HostNotice = { group: "sync", title: "Synced", body: "Done", href: "/", expiresAt: now + day };

function fakeAdapter(): {
  publish: Mock<HostNotificationAdapter["publish"]>;
  clear: Mock<HostNotificationAdapter["clear"]>;
} {
  return { publish: vi.fn<HostNotificationAdapter["publish"]>(), clear: vi.fn<HostNotificationAdapter["clear"]>() };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("publishHostNotice", () => {
  it("publishes active notices and clears expired ones", async () => {
    const adapter = fakeAdapter();
    await publishHostNotice(adapter, notice, now);
    expect(adapter.publish).toHaveBeenCalledWith(notice);
    await publishHostNotice(adapter, { ...notice, expiresAt: now }, now);
    expect(adapter.clear).toHaveBeenCalledWith("sync");
  });
});

describe("watchNoticeExpiry", () => {
  it("clears the group once the notice expires and stops when disposed", async () => {
    vi.useFakeTimers({ now });
    const adapter = fakeAdapter();
    const stop = watchNoticeExpiry(adapter, { ...notice, expiresAt: now + 1_000 }, vi.fn<(error: unknown) => void>());
    await vi.advanceTimersByTimeAsync(999);
    expect(adapter.clear).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.clear).toHaveBeenCalledWith("sync");
    stop();
    const second = fakeAdapter();
    watchNoticeExpiry(second, { ...notice, expiresAt: now + 5_000 }, vi.fn<(error: unknown) => void>())();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(second.clear).not.toHaveBeenCalled();
  });
});

describe("browserNotificationAdapter", () => {
  it("reports unsupported without the Notifications API", async () => {
    expect(notificationPermission()).toBe("unsupported");
    await expect(requestNotificationPermission()).resolves.toBe("unsupported");
  });

  it("asks for permission only while it is undecided", async () => {
    const requestPermission = vi.fn<() => Promise<NotificationPermission>>(() => Promise.resolve("granted"));
    vi.stubGlobal("Notification", { permission: "default", requestPermission });
    await expect(requestNotificationPermission()).resolves.toBe("granted");
    vi.stubGlobal("Notification", { permission: "denied", requestPermission });
    await expect(requestNotificationPermission()).resolves.toBe("denied");
    expect(requestPermission).toHaveBeenCalledOnce();
  });

  it("shows and clears notifications through the service worker when permitted", async () => {
    vi.stubGlobal("Notification", { permission: "granted" });
    const close = vi.fn<() => void>();
    const showNotification = vi.fn<(title: string, options: NotificationOptions) => Promise<void>>(() =>
      Promise.resolve(),
    );
    const getNotifications = vi.fn<(filter: GetNotificationOptions) => Promise<{ close: () => void }[]>>(() =>
      Promise.resolve([{ close }]),
    );
    vi.stubGlobal("navigator", {
      serviceWorker: { getRegistration: () => Promise.resolve({ showNotification, getNotifications }) },
    });
    const adapter = browserNotificationAdapter();
    await adapter.publish({ ...notice, launch: "a=1", icon: "/logo.png" });
    expect(showNotification).toHaveBeenCalledWith("Synced", {
      body: "Done",
      tag: "sync",
      data: { href: "/", expiresAt: notice.expiresAt, launch: "a=1" },
      icon: "/logo.png",
    });
    await adapter.clear("sync");
    expect(getNotifications).toHaveBeenCalledWith({ tag: "sync" });
    expect(close).toHaveBeenCalled();
  });

  it("shows nothing without permission and uses the active worker by default", async () => {
    vi.stubGlobal("Notification", { permission: "denied" });
    const showNotification = vi.fn<() => Promise<void>>(() => Promise.resolve());
    const getRegistration = vi.fn<() => Promise<unknown>>(() =>
      Promise.resolve({ showNotification, getNotifications: () => Promise.resolve([]) }),
    );
    vi.stubGlobal("navigator", { serviceWorker: { getRegistration } });
    const adapter = browserNotificationAdapter();
    await adapter.publish(notice);
    expect(showNotification).not.toHaveBeenCalled();
    vi.stubGlobal("Notification", { permission: "granted" });
    await adapter.publish(notice);
    expect(getRegistration).toHaveBeenCalled();
    expect(showNotification).toHaveBeenCalledOnce();
  });
});

describe("setAppBadge", () => {
  it("sets and clears the badge where the Badging API exists", async () => {
    const setBadge = vi.fn<(count: number) => Promise<void>>(() => Promise.resolve());
    const clearAppBadge = vi.fn<() => Promise<void>>(() => Promise.resolve());
    vi.stubGlobal("navigator", { setAppBadge: setBadge, clearAppBadge });
    await setAppBadge(3);
    expect(setBadge).toHaveBeenCalledWith(3);
    await setAppBadge(0);
    expect(clearAppBadge).toHaveBeenCalledOnce();
    vi.stubGlobal("navigator", {});
    await expect(setAppBadge(1)).resolves.toBeUndefined();
  });
});
