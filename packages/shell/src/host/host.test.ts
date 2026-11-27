import { afterEach, describe, expect, it, vi } from "vitest";
import {
  browserNotificationAdapter,
  notificationPermission,
  publishHostNotice,
  requestNotificationPermission,
  setAppBadge,
  watchNoticeExpiry,
} from "./host.js";
import type { HostNotice } from "./host.js";

const day = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 27);
const notice: HostNotice = { group: "sync", title: "Synced", body: "Done", href: "/", expiresAt: now + day };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("publishHostNotice", () => {
  it("publishes active notices and clears expired ones", async () => {
    const adapter = { publish: vi.fn(), clear: vi.fn() };
    await publishHostNotice(adapter, notice, now);
    expect(adapter.publish).toHaveBeenCalledWith(notice);
    await publishHostNotice(adapter, { ...notice, expiresAt: now }, now);
    expect(adapter.clear).toHaveBeenCalledWith("sync");
  });
});

describe("watchNoticeExpiry", () => {
  it("clears the group once the notice expires and stops when disposed", async () => {
    vi.useFakeTimers({ now });
    const adapter = { publish: vi.fn(), clear: vi.fn() };
    const stop = watchNoticeExpiry(adapter, { ...notice, expiresAt: now + 1_000 }, vi.fn());
    await vi.advanceTimersByTimeAsync(999);
    expect(adapter.clear).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.clear).toHaveBeenCalledWith("sync");
    stop();
    const second = { publish: vi.fn(), clear: vi.fn() };
    watchNoticeExpiry(second, { ...notice, expiresAt: now + 5_000 }, vi.fn())();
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
    const requestPermission = vi.fn(async () => "granted" as const);
    vi.stubGlobal("Notification", { permission: "default", requestPermission });
    await expect(requestNotificationPermission()).resolves.toBe("granted");
    vi.stubGlobal("Notification", { permission: "denied", requestPermission });
    await expect(requestNotificationPermission()).resolves.toBe("denied");
    expect(requestPermission).toHaveBeenCalledOnce();
  });

  it("shows and clears notifications through the service worker when permitted", async () => {
    vi.stubGlobal("Notification", { permission: "granted" });
    const close = vi.fn();
    const registration = {
      showNotification: vi.fn(async () => undefined),
      getNotifications: vi.fn(async () => [{ close }]),
    } as unknown as ServiceWorkerRegistration;
    const adapter = browserNotificationAdapter(registration);
    await adapter.publish({ ...notice, launch: "a=1", icon: "/logo.png" });
    expect(registration.showNotification).toHaveBeenCalledWith("Synced", {
      body: "Done",
      tag: "sync",
      data: { href: "/", expiresAt: notice.expiresAt, launch: "a=1" },
      icon: "/logo.png",
    });
    await adapter.clear("sync");
    expect(registration.getNotifications).toHaveBeenCalledWith({ tag: "sync" });
    expect(close).toHaveBeenCalled();
  });

  it("shows nothing without permission and uses the active worker by default", async () => {
    vi.stubGlobal("Notification", { permission: "denied" });
    const showNotification = vi.fn(async () => undefined);
    const getRegistration = vi.fn(async () => ({ showNotification, getNotifications: async () => [] }));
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
    const setBadge = vi.fn(async () => undefined);
    const clearAppBadge = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { setAppBadge: setBadge, clearAppBadge });
    await setAppBadge(3);
    expect(setBadge).toHaveBeenCalledWith(3);
    await setAppBadge(0);
    expect(clearAppBadge).toHaveBeenCalledOnce();
    vi.stubGlobal("navigator", {});
    await expect(setAppBadge(1)).resolves.toBeUndefined();
  });
});
