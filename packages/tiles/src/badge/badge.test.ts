import { describe, expect, it, vi } from "vitest";

import { createManualScheduler } from "../scheduler/scheduler.js";
import { badgeAdapter } from "./badge-adapter.js";
import { badgeDisplay, badgeGlyphs, countBadge, glyphBadge, normalizeBadge } from "./badge-content.js";
import { createBadgeStore } from "./badge-state.js";

function fakeHost() {
  return {
    setAppBadge: vi.fn<(contents?: number) => Promise<void>>(() => Promise.resolve()),
    clearAppBadge: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  };
}

describe("badge content", () => {
  it("normalizes counts and glyphs", () => {
    expect(normalizeBadge(countBadge(3))).toEqual({ kind: "number", value: 3 });
    expect(normalizeBadge(countBadge(0))).toBeNull();
    expect(normalizeBadge(null)).toBeNull();
    expect(normalizeBadge(glyphBadge("new-message"))).toEqual({ kind: "glyph", glyph: "new-message" });
  });

  it.each([
    [{ kind: "number", value: -1 }, "whole number"],
    [{ kind: "number", value: 1.5 }, "whole number"],
    [{ kind: "glyph", glyph: "sleeping" }, "Unknown badge glyph"],
    [{ kind: "emoji" }, "Unknown badge kind"],
    ["3", "A badge is"],
  ])("rejects %j", (value, message) => {
    expect(() => normalizeBadge(value)).toThrow(message);
  });

  it("offers twelve status glyphs", () => {
    expect(badgeGlyphs).toHaveLength(12);
  });

  it("shows 1–99 as-is and larger counts as 99+, localized", () => {
    expect(badgeDisplay(countBadge(1))).toEqual({ kind: "number", text: "1", count: 1 });
    expect(badgeDisplay(countBadge(99))).toMatchObject({ text: "99" });
    expect(badgeDisplay(countBadge(1000))).toMatchObject({ text: "99+", count: 1000 });
    expect(badgeDisplay(countBadge(12), "desktop", "ar-EG")).toMatchObject({ text: "١٢" });
    expect(badgeDisplay(countBadge(12), "desktop", "")).toEqual(badgeDisplay(countBadge(12)));
    expect(badgeDisplay(countBadge(12), "desktop", "i-klingon")).toEqual(badgeDisplay(countBadge(12)));
    expect(badgeDisplay(null)).toBeNull();
  });

  it("shows only alert and attention on the phone", () => {
    expect(badgeDisplay(glyphBadge("playing"), "phone")).toBeNull();
    expect(badgeDisplay(glyphBadge("alert"), "phone")).toEqual({ kind: "glyph", glyph: "alert" });
    expect(badgeDisplay(glyphBadge("playing"), "desktop")).toEqual({ kind: "glyph", glyph: "playing" });
  });
});

describe("createBadgeStore", () => {
  it("sets, expires and mirrors to the app icon", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const host = fakeHost();
    const store = createBadgeStore({ scheduler, adapter: badgeAdapter(host) });
    const listener = vi.fn<() => void>();
    store.subscribe(listener);
    store.set(countBadge(3), { expires: 1000 });
    expect(store.get()).toEqual(countBadge(3));
    expect(host.setAppBadge).toHaveBeenCalledWith(3);
    scheduler.advance(999);
    expect(store.get()).not.toBeNull();
    scheduler.advance(1);
    expect(store.get()).toBeNull();
    expect(host.clearAppBadge).toHaveBeenCalled();
    store.set(glyphBadge("alert"));
    expect(host.setAppBadge).toHaveBeenLastCalledWith();
    store.set(glyphBadge("alert"));
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("ignores expired badges and resumes expiry", () => {
    const scheduler = createManualScheduler({ now: 5000 });
    const store = createBadgeStore({ scheduler });
    store.set(countBadge(4), { expires: 4000 });
    expect(store.get()).toBeNull();
    store.set(countBadge(4), { expires: 6000 });
    store.suspend();
    scheduler.advance(2000);
    expect(store.get()).not.toBeNull();
    store.resume();
    expect(store.get()).toBeNull();
  });

  it("keeps a replacement visible until a suspended badge resumes", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const store = createBadgeStore({ scheduler });

    store.set(countBadge(2), { expires: 1000 });
    store.suspend();
    store.set(countBadge(7), { expires: 1500 });
    scheduler.advance(2000);

    expect(store.get()).toEqual(countBadge(7));
    expect(scheduler.pending()).toBe(0);
    store.resume();
    expect(store.get()).toBeNull();
  });

  it("keeps its expiry and subscribers working when the host throws immediately", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const adapter = {
      supported: true,
      set() {
        throw new Error("Badging unavailable");
      },
      clear: () => Promise.resolve(),
    };
    const store = createBadgeStore({ scheduler, adapter });
    const listener = vi.fn<() => void>();
    store.subscribe(listener);

    store.set(countBadge(3), { expires: 1000 });
    expect(store.get()).toEqual(countBadge(3));
    expect(listener).toHaveBeenCalledOnce();
    scheduler.advance(1000);
    expect(store.get()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("rejects an invalid expiry without replacing the badge or its timer", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const store = createBadgeStore({ scheduler });

    store.set(countBadge(3), { expires: 1000 });
    expect(() => store.set(countBadge(5), { expires: Number.NaN })).toThrow("expires");
    expect(store.get()).toEqual(countBadge(3));
    scheduler.advance(1000);
    expect(store.get()).toBeNull();
  });
});

describe("badgeAdapter", () => {
  it("reports support and does nothing without the Badging API", async () => {
    expect(badgeAdapter({}).supported).toBe(false);
    await expect(badgeAdapter({}).set(countBadge(4))).resolves.toBeUndefined();
    const host = fakeHost();
    await badgeAdapter(host).set(null);
    expect(host.clearAppBadge).toHaveBeenCalledOnce();
  });
});
