import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { TileContent } from "../content/tile-content.js";
import { createManualScheduler } from "../scheduler/scheduler.js";
import { createTileQueue, useTileQueue, validateTileNotification, visibleTileNotifications } from "./tile-queue.js";

const both = (text: string): TileContent => ({
  medium: { layout: "body", body: text },
  wide: { layout: "body", body: text },
});
const wideOnly = (text: string): TileContent => ({ wide: { layout: "body", body: text } });
const bodies = (notifications: readonly { content: TileContent }[]) =>
  notifications.map((entry) => {
    const layout = entry.content.wide ?? entry.content.medium;
    return layout && "body" in layout ? layout.body : undefined;
  });
const desktop = { formFactor: "desktop" } as const;

/** A `Storage` stand-in backed by a map. */
function memoryStorage() {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string): string | null => store.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      store.set(key, value);
    },
    removeItem: (key: string): void => {
      store.delete(key);
    },
  };
  return { store, storage };
}

interface FeedResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

/** A `fetch` stand-in that answers every request with `body` as JSON. */
function feed(body: unknown) {
  return vi.fn<(input: string) => Promise<FeedResponse>>(() =>
    Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) }),
  );
}

describe("createTileQueue", () => {
  it("shows the newest update without cycling and keeps five", () => {
    const queue = createTileQueue({ scheduler: createManualScheduler() });
    for (const text of ["1", "2", "3"]) queue.push({ content: both(text) });
    expect(bodies(visibleTileNotifications(queue.getSnapshot(), "wide", desktop))).toEqual(["3"]);
    queue.setCycling(true);
    for (const text of ["4", "5", "6", "7"]) queue.push({ content: both(text) });
    expect(bodies(queue.getSnapshot().notifications)).toEqual(["7", "6", "5", "4", "3"]);
    expect(visibleTileNotifications(queue.getSnapshot(), "medium", desktop)).toHaveLength(5);
  });

  it("cycles per size", () => {
    const queue = createTileQueue({ scheduler: createManualScheduler() });
    queue.setCycling(true, ["wide"]);
    for (const text of ["a", "b"]) queue.push({ content: both(text) });
    expect(visibleTileNotifications(queue.getSnapshot(), "wide", desktop)).toHaveLength(2);
    expect(visibleTileNotifications(queue.getSnapshot(), "medium", desktop)).toHaveLength(1);
  });

  it("replaces tagged updates", () => {
    const queue = createTileQueue({ scheduler: createManualScheduler() });
    queue.setCycling(true);
    for (const [text, tag] of [
      ["weather", "weather"],
      ["mail", "mail"],
      ["weather 2", "weather"],
    ] as const) {
      queue.push({ content: both(text), tag });
    }
    expect(bodies(queue.getSnapshot().notifications)).toEqual(["weather 2", "mail"]);
    expect(() => queue.push({ content: both("x"), tag: "a-very-long-tag-name" })).toThrow("1–16 characters");
  });

  it("skips updates without content for the size", () => {
    const queue = createTileQueue({ scheduler: createManualScheduler() });
    for (const content of [both("both"), wideOnly("wide")]) queue.push({ content });
    const state = queue.getSnapshot();
    expect(bodies(visibleTileNotifications(state, "wide", desktop))).toEqual(["wide"]);
    expect(bodies(visibleTileNotifications(state, "medium", desktop))).toEqual(["both"]);
    expect(visibleTileNotifications(state, "small", desktop)).toEqual([]);
  });

  it("drops updates when they expire and after a week", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const queue = createTileQueue({ scheduler });
    const listener = vi.fn<() => void>();
    queue.subscribe(listener);
    queue.setCycling(true);
    for (const notification of [
      { content: both("old") },
      { content: both("short"), expires: 60_000 },
      { content: both("gone"), expires: 0 },
    ]) {
      queue.push(notification);
    }
    expect(bodies(queue.getSnapshot().notifications)).toEqual(["short", "old"]);
    scheduler.advance(60_000);
    expect(bodies(queue.getSnapshot().notifications)).toEqual(["old"]);
    scheduler.advance(7 * 86_400_000);
    expect(queue.getSnapshot().notifications).toEqual([]);
    expect(listener).toHaveBeenCalled();
  });

  it("delivers scheduled updates", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const queue = createTileQueue({ scheduler });
    const id = queue.schedule({ content: both("later"), at: 5000 });
    queue.schedule({ content: both("never"), at: 6000, id: "never" });
    queue.unschedule("never");
    expect(queue.getSnapshot().scheduled.map((entry) => entry.id)).toEqual([id]);
    expect(() => queue.schedule({ content: both("x"), at: 1, id })).toThrow("already scheduled");
    scheduler.advance(4999);
    expect(queue.getSnapshot().notifications).toEqual([]);
    scheduler.advance(1);
    expect(bodies(queue.getSnapshot().notifications)).toEqual(["later"]);
    expect(queue.getSnapshot().scheduled).toEqual([]);
  });

  it("reconciles missed deliveries and expiry in one snapshot when resumed", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const queue = createTileQueue({ scheduler, staleAfter: 10 });
    queue.push({ content: both("initial"), expires: 4 });
    queue.schedule({ content: both("superseded"), tag: "message", at: 2 });
    queue.schedule({ content: both("stale"), at: 3 });
    queue.suspend();
    scheduler.advance(9);
    queue.push({ content: both("fresh"), tag: "message" });
    queue.schedule({ content: both("scheduled"), at: 7 });
    expect(scheduler.pending()).toBe(0);

    scheduler.advance(5);
    const snapshots: (string | undefined)[][] = [];
    queue.subscribe(() => snapshots.push(bodies(queue.getSnapshot().notifications)));
    queue.resume();
    expect(snapshots).toEqual([["fresh", "scheduled"]]);
    expect(queue.getSnapshot().scheduled).toEqual([]);
    scheduler.advance(3);
    expect(snapshots).toEqual([["fresh", "scheduled"], ["fresh"]]);
  });

  it("keeps expiry, delivery and polling stopped after disposal", () => {
    const scheduler = createManualScheduler({ now: 0 });
    const fetch = feed({ content: both("polled") });
    const queue = createTileQueue({ scheduler, fetch });
    queue.schedule({ content: both("scheduled"), at: 5000 });
    queue.poll("https://example.com/tile.json", { every: "hour" });
    queue.dispose();
    queue.setEnabled(false);
    queue.resume();
    queue.poll("https://example.com/tile.json", { every: "hour" });
    expect(scheduler.pending()).toBe(0);
    scheduler.advance(10_000);
    expect(fetch).not.toHaveBeenCalled();
    expect(queue.getSnapshot().notifications).toEqual([]);
  });

  it("clears and honors turning the live tile off", () => {
    const queue = createTileQueue({ scheduler: createManualScheduler() });
    queue.push({ content: both("a") });
    queue.setEnabled(false);
    expect(visibleTileNotifications(queue.getSnapshot(), "medium", desktop)).toEqual([]);
    queue.setEnabled(true);
    queue.clear();
    expect(queue.getSnapshot().notifications).toEqual([]);
  });

  it("hides private updates on public surfaces", () => {
    const queue = createTileQueue({ scheduler: createManualScheduler() });
    queue.push({ content: both("secret"), private: true });
    expect(
      visibleTileNotifications(queue.getSnapshot(), "medium", { formFactor: "desktop", publicSurface: true }),
    ).toEqual([]);
    expect(visibleTileNotifications(queue.getSnapshot(), "medium", desktop)).toHaveLength(1);
  });

  it("persists and validates storage", () => {
    const { store, storage } = memoryStorage();
    const scheduler = createManualScheduler({ now: 0 });
    const first = createTileQueue({ scheduler, storage });
    first.setCycling(true);
    first.push({ content: both("kept"), tag: "t" });
    const second = createTileQueue({ scheduler, storage });
    expect(bodies(second.getSnapshot().notifications)).toEqual(["kept"]);
    expect(second.getSnapshot().cycle.wide).toBe(true);
    store.set(
      "metro-tile-queue",
      JSON.stringify({ version: 1, notifications: [{ content: { medium: { layout: "nope" } }, deliveredAt: 0 }] }),
    );
    expect(createTileQueue({ scheduler, storage }).getSnapshot().notifications).toEqual([]);
    const onError = vi.fn<(error: unknown) => void>();
    store.set("metro-tile-queue", "{");
    createTileQueue({ scheduler, storage, onError });
    expect(onError).toHaveBeenCalled();
    expect(store.has("metro-tile-queue")).toBe(false);
  });

  it("generates a fresh schedule ID after restoring pending entries", () => {
    const { storage } = memoryStorage();
    const scheduler = createManualScheduler({ now: 0 });
    const original = createTileQueue({ storage, scheduler });
    const first = original.schedule({ at: 2000, content: both("first") });
    original.dispose();

    const restored = createTileQueue({ storage, scheduler });
    const second = restored.schedule({ at: 3000, content: both("second") });
    expect(restored.getSnapshot().scheduled.map((entry) => entry.id)).toEqual([first, second]);
    expect(second).not.toBe(first);
  });

  it("polls a JSON feed", async () => {
    const scheduler = createManualScheduler({ now: 0 });
    const fetch = feed({ content: both("Polled"), tag: "feed", expires: 3_600_000 });
    const queue = createTileQueue({ scheduler, fetch });
    queue.poll("https://example.com/tile.json", { every: "half-hour" });
    scheduler.advance(0);
    await vi.waitFor(() => expect(bodies(queue.getSnapshot().notifications)).toEqual(["Polled"]));
    expect(queue.getSnapshot().notifications[0]).toMatchObject({ tag: "feed", expires: 3_600_000 });
    scheduler.advance(1_800_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    queue.stopPolling();
    scheduler.advance(1_800_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(() => queue.poll([], { every: "hour" })).toThrow("1–5 feeds");
  });

  it("reports invalid feed responses", async () => {
    const onError = vi.fn<(error: unknown) => void>();
    const fetch = feed({ content: {} });
    const scheduler = createManualScheduler({ now: 0 });
    const queue = createTileQueue({ scheduler, fetch, onError });
    queue.poll(["https://a.example/", "https://b.example/"], { every: 60_000 });
    expect(queue.getSnapshot().cycle).toEqual({ medium: true, wide: true, large: true });
    scheduler.advance(0);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(2));
  });

  it("keeps other feeds updating while one response is pending", async () => {
    const scheduler = createManualScheduler({ now: 0 });
    const fetch = feed({ content: both("fast"), tag: "same" });
    fetch.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          scheduler.schedule(() => {
            resolve({ ok: true, status: 200, json: () => Promise.resolve({ content: both("slow"), tag: "same" }) });
          }, 150);
        }),
    );
    const queue = createTileQueue({ scheduler, fetch });
    queue.poll(["https://slow.example/", "https://fast.example/"], { every: 100 });
    scheduler.advance(0);
    await vi.waitFor(() => expect(bodies(queue.getSnapshot().notifications)).toEqual(["fast"]));
    scheduler.advance(100);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "https://slow.example/",
      "https://fast.example/",
      "https://fast.example/",
    ]);
    scheduler.advance(50);
    await vi.waitFor(() => expect(bodies(queue.getSnapshot().notifications)).toEqual(["slow", "fast"]));
  });

  it("ignores rejected responses from a replaced poll", async () => {
    const scheduler = createManualScheduler({ now: 0 });
    const fetch = feed({ content: both("current") });
    fetch.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          scheduler.schedule(() => reject(new Error("The replaced feed failed")), 10);
        }),
    );
    const onError = vi.fn<(error: unknown) => void>();
    const queue = createTileQueue({ scheduler, fetch, onError });
    queue.poll("https://replaced.example/", { every: 100 });
    scheduler.advance(0);
    queue.poll("https://current.example/", { every: 100 });
    scheduler.advance(0);
    scheduler.advance(10);
    await vi.waitFor(() => expect(bodies(queue.getSnapshot().notifications)).toEqual(["current"]));
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("useTileQueue", () => {
  it("prepares the restored snapshot without starting timers or writing storage during render", () => {
    const { store, storage } = memoryStorage();
    const scheduler = createManualScheduler({ now: 0 });
    const original = createTileQueue({ storage, scheduler });
    original.schedule({ at: 100, content: both("due") });
    original.schedule({ at: 300, content: both("future") });
    original.dispose();
    scheduler.advance(200);
    const saved = store.get("metro-tile-queue");

    function QueueSnapshot() {
      const { state } = useTileQueue({ storage, scheduler });
      return createElement("div", undefined, bodies(state.notifications).join(", "));
    }

    expect(renderToString(createElement(QueueSnapshot))).toBe("<div>due</div>");
    expect(scheduler.pending()).toBe(0);
    expect(store.get("metro-tile-queue")).toBe(saved);
  });
});

describe("validateTileNotification", () => {
  it("validates updates from any source", () => {
    expect(validateTileNotification({ content: both("x"), tag: "t", expires: 5, private: true })).toMatchObject({
      tag: "t",
      private: true,
    });
    expect(() => validateTileNotification({ content: both("x"), expires: "soon" })).toThrow("expires");
    expect(() => validateTileNotification({ content: both("x"), private: "yes" })).toThrow("private");
    expect(() => validateTileNotification(null)).toThrow("A tile update is");
  });
});
