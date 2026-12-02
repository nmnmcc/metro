import { describe, expect, it, vi } from "vitest";

import type { HostNotificationAdapter } from "../host/host.js";
import { createToastQueue, toastNotice } from "./queue.js";
import type { Toast, ToastClock, ToastDismissReason } from "./queue.js";

function fakeClock(start = 0): ToastClock & { advance: (ms: number) => void } {
  let now = start;
  let timers: { at: number; callback: () => void; id: number }[] = [];
  let next = 0;
  return {
    now: () => now,
    setTimeout: (callback, ms) => {
      next += 1;
      timers.push({ at: now + ms, callback, id: next });
      return next;
    },
    clearTimeout: (handle) => {
      timers = timers.filter((timer) => timer.id !== handle);
    },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let due: (typeof timers)[number] | undefined;
        for (const timer of timers) if (timer.at <= end && (!due || timer.at < due.at)) due = timer;
        if (!due) break;
        timers = timers.filter((timer) => timer !== due);
        now = due.at;
        due.callback();
      }
      now = end;
    },
  };
}

const texts = (snapshot: ReturnType<ReturnType<typeof createToastQueue>["getSnapshot"]>): string[] =>
  snapshot.entries.map((entry) => entry.toast.content.title);

describe("toastNotice", () => {
  it("maps a toast to a system notification", () => {
    expect(
      toastNotice(
        {
          id: "t",
          tag: "sync",
          content: { title: "Photos", body: "3 new", detail: "Coast", launch: "a=1", duration: "long", silent: true },
        },
        0,
      ),
    ).toEqual({
      group: "sync",
      title: "Photos",
      body: "3 new\nCoast",
      href: "",
      expiresAt: 86_400_000,
      launch: "a=1",
      silent: true,
      requireInteraction: true,
    });
  });
});

describe("createToastQueue", () => {
  it("shows up to capacity toasts and queues the rest", () => {
    const clock = fakeClock();
    const queue = createToastQueue({ clock, capacity: 2 });
    queue.show({ title: "a" });
    queue.show({ title: "b" });
    queue.show({ title: "c" });
    expect(texts(queue.getSnapshot())).toEqual(["a", "b"]);
    expect(queue.getSnapshot().queued).toBe(1);
  });

  it("times out short and long toasts and promotes queued toasts", () => {
    const clock = fakeClock();
    const dismissed = vi.fn<(reason: ToastDismissReason, toast: Toast) => void>();
    const queue = createToastQueue({ clock, capacity: 1 });
    queue.show({ title: "short" }, { onDismiss: dismissed });
    queue.show({ title: "long", duration: "long" });
    clock.advance(6_999);
    expect(texts(queue.getSnapshot())).toEqual(["short"]);
    clock.advance(1);
    expect(dismissed).toHaveBeenCalledOnce();
    expect(dismissed.mock.calls[0]?.[0]).toBe("timed-out");
    expect(dismissed.mock.calls[0]?.[1].content.title).toBe("short");
    expect(texts(queue.getSnapshot())).toEqual(["long"]);
    clock.advance(24_999);
    expect(texts(queue.getSnapshot())).toEqual(["long"]);
    clock.advance(1);
    expect(queue.getSnapshot().entries).toEqual([]);
  });

  it("reports activation with launch arguments", () => {
    const clock = fakeClock();
    const onActivate = vi.fn<(launch: string, toast: Toast) => void>();
    const own = vi.fn<(launch: string, toast: Toast) => void>();
    const queue = createToastQueue({ clock, onActivate });
    const toast = queue.show({ title: "Hi", launch: "photo=1" }, { onActivate: own });
    queue.activate(toast);
    expect(own).toHaveBeenCalledWith("photo=1", toast);
    expect(onActivate).toHaveBeenCalledWith("photo=1", toast);
    expect(queue.getSnapshot().entries).toEqual([]);
  });

  it("keeps a leaving toast for its exit motion", () => {
    const clock = fakeClock();
    const queue = createToastQueue({ clock, exitDuration: 300 });
    const toast = queue.show({ title: "a" });
    queue.dismiss(toast);
    expect(queue.getSnapshot().entries[0]?.phase).toBe("leaving");
    clock.advance(300);
    expect(queue.getSnapshot().entries).toEqual([]);
  });

  it("reuses a slot after the renderer finishes its exit", () => {
    const clock = fakeClock();
    const queue = createToastQueue({ clock, capacity: 1, exitDuration: 300 });
    const first = queue.show({ title: "First" });
    const second = queue.show({ title: "Second" });
    queue.dismiss(first);
    expect(queue.getSnapshot().entries).toEqual([{ toast: first, phase: "leaving" }]);
    expect(queue.getSnapshot().queued).toBe(1);
    queue.finishExit?.(first);
    expect(queue.getSnapshot().entries).toEqual([{ toast: second, phase: "visible" }]);
    expect(queue.getSnapshot().queued).toBe(0);
  });

  it("requeues excess toasts when the display shrinks to one slot", () => {
    const clock = fakeClock();
    const queue = createToastQueue({ clock });
    const first = queue.show({ title: "First", duration: "long" });
    const second = queue.show({ title: "Second" });
    queue.show({ title: "Third" });
    queue.show({ title: "Fourth" });
    queue.configure({ capacity: 1 });
    expect(queue.getSnapshot().entries).toEqual([{ toast: first, phase: "visible" }]);
    expect(queue.getSnapshot().queued).toBe(3);
    clock.advance(8_000);
    queue.dismiss(first);
    expect(queue.getSnapshot().entries).toEqual([{ toast: second, phase: "visible" }]);
    expect(queue.getSnapshot().queued).toBe(2);
  });

  it("pauses the timeout while the user is on the toast", () => {
    const clock = fakeClock();
    const queue = createToastQueue({ clock });
    const toast = queue.show({ title: "a" });
    clock.advance(5_000);
    queue.pause(toast);
    clock.advance(60_000);
    expect(queue.getSnapshot().entries).toHaveLength(1);
    queue.resume(toast);
    clock.advance(1_999);
    expect(queue.getSnapshot().entries).toHaveLength(1);
    clock.advance(1);
    expect(queue.getSnapshot().entries).toHaveLength(0);
  });

  it("expires a toast at its deadline even when the display time is paused", () => {
    const clock = fakeClock();
    const onDismiss = vi.fn<(reason: ToastDismissReason, toast: Toast) => void>();
    const queue = createToastQueue({ clock, capacity: 1 });
    const first = queue.show({ title: "First" }, { expiresAt: 3_000, onDismiss });
    const next = queue.show({ title: "Second" });
    clock.advance(1_000);
    queue.pause(first);
    clock.advance(1_999);
    expect(queue.getSnapshot().entries[0]?.toast).toBe(first);
    clock.advance(1);
    expect(onDismiss).toHaveBeenCalledWith("timed-out", first);
    expect(queue.getSnapshot().entries[0]?.toast).toBe(next);
  });

  it("replaces toasts with the same tag and group", () => {
    const clock = fakeClock();
    const queue = createToastQueue({ clock, capacity: 1 });
    queue.show({ title: "first" }, { tag: "sync", group: "a" });
    queue.show({ title: "queued" }, { tag: "other" });
    queue.show({ title: "second" }, { tag: "sync", group: "a" });
    queue.show({ title: "queued 2" }, { tag: "other" });
    expect(texts(queue.getSnapshot())).toEqual(["second"]);
    expect(queue.getSnapshot().queued).toBe(1);
  });

  it("drops expired toasts and hides pop-ups while muted", () => {
    const clock = fakeClock(1_000);
    const queue = createToastQueue({ clock });
    queue.show({ title: "old" }, { expiresAt: 1_000 });
    expect(queue.getSnapshot().entries).toEqual([]);
    queue.show({ title: "visible" });
    queue.mute(1_000 + 3_600_000);
    expect(queue.getSnapshot().entries).toEqual([]);
    queue.show({ title: "muted" });
    expect(queue.getSnapshot().entries).toEqual([]);
    clock.advance(3_600_000);
    expect(queue.getSnapshot().mutedUntil).toBeNull();
    queue.show({ title: "back" });
    expect(texts(queue.getSnapshot())).toEqual(["back"]);
  });

  it("sends toasts to the system while the app is in the background", async () => {
    const clock = fakeClock();
    const publish = vi.fn<HostNotificationAdapter["publish"]>();
    const clear = vi.fn<HostNotificationAdapter["clear"]>();
    const queue = createToastQueue({ clock, system: { publish, clear }, background: () => true });
    queue.show({ title: "Away" });
    await Promise.resolve();
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({ title: "Away" }));
    expect(queue.getSnapshot().entries).toEqual([]);
  });

  it("keeps visible toasts when the mute deadline has already passed", () => {
    const clock = fakeClock(1_000);
    const queue = createToastQueue({ clock });
    const toast = queue.show({ title: "Visible" });
    queue.mute(999);
    expect(queue.getSnapshot().mutedUntil).toBeNull();
    expect(queue.getSnapshot().entries[0]?.toast).toBe(toast);
  });

  it("treats synchronous host delivery failures as best effort", () => {
    const clock = fakeClock();
    const publish = vi.fn<HostNotificationAdapter["publish"]>(() => {
      throw new Error("Host unavailable");
    });
    const clear = vi.fn<HostNotificationAdapter["clear"]>();
    const queue = createToastQueue({ clock, system: { publish, clear }, background: () => true });
    expect(() => queue.show({ title: "Away" })).not.toThrow();
    expect(queue.getSnapshot().entries).toEqual([]);
  });

  it("hides queued toasts and notifies subscribers", () => {
    const clock = fakeClock();
    const listener = vi.fn<() => void>();
    const queue = createToastQueue({ clock, capacity: 1 });
    queue.subscribe(listener);
    queue.show({ title: "a" });
    const queued = queue.show({ title: "b" });
    queue.hide(queued);
    expect(queue.getSnapshot().queued).toBe(0);
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
