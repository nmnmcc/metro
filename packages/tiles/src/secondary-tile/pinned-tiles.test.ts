import { describe, expect, it, vi } from "vitest";

import { createPinnedTileStore, readTileLaunch, tileLaunchUrl, validatePinnedTile } from "./pinned-tiles.js";

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    store,
    storage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  };
}

const seattle = { id: "city.seattle", name: "Seattle", arguments: "city=seattle", logo: { medium: "/s.png" } };

describe("validatePinnedTile", () => {
  it("fills pinnedAt and keeps known fields", () => {
    expect(validatePinnedTile(seattle, 42)).toEqual({ ...seattle, pinnedAt: 42 });
  });

  it.each([
    [{ ...seattle, id: "" }, "id"],
    [{ ...seattle, id: "-start" }, "id"],
    [{ ...seattle, id: "a".repeat(65) }, "id"],
    [{ ...seattle, id: "has space" }, "id"],
    [{ ...seattle, name: "  " }, "name"],
    [{ ...seattle, arguments: "x".repeat(2049) }, "arguments"],
    [{ ...seattle, logo: { huge: "/a.png" } }, "logo"],
    [{ ...seattle, size: "giant" }, "size"],
    [{ ...seattle, background: "red" }, "background"],
  ])("rejects %j", (value, field) => {
    expect(() => validatePinnedTile(value)).toThrow(field);
  });
});

describe("createPinnedTileStore", () => {
  it("pins, replaces, unpins and persists", () => {
    const { storage } = memoryStorage();
    let now = 1;
    const store = createPinnedTileStore({ storage, now: () => now++ });
    const listener = vi.fn<() => void>();
    store.subscribe(listener);
    store.pin(seattle);
    store.pin({ ...seattle, name: "Home" });
    expect(store.list()).toEqual([{ ...seattle, name: "Home", pinnedAt: 1 }]);
    expect(createPinnedTileStore({ storage }).has("city.seattle")).toBe(true);
    expect(store.unpin("city.seattle")).toBe(true);
    expect(store.unpin("city.seattle")).toBe(false);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("updates a pin in place and reads writes from other stores using the same key", () => {
    const { storage } = memoryStorage();
    let now = 1;
    const first = createPinnedTileStore({ storage, now: () => now });
    const second = createPinnedTileStore({ storage, now: () => now });
    const other = createPinnedTileStore({ storage, key: "other-app-pins" });
    const listener = vi.fn<() => void>();
    const otherListener = vi.fn<() => void>();
    const unsubscribe = second.subscribe(listener);
    const unsubscribeOther = other.subscribe(otherListener);
    const portland = { ...seattle, id: "city.portland", name: "Portland" };

    expect(first.list()).toEqual([]);
    first.pin(seattle);
    now = 2;
    second.pin(portland);
    now = 3;
    first.pin({ ...seattle, name: "Home" });

    expect(second.list()).toEqual([
      { ...seattle, name: "Home", pinnedAt: 1 },
      { ...portland, pinnedAt: 2 },
    ]);
    expect(second.list()).toBe(second.list());
    expect(listener).toHaveBeenCalledTimes(3);
    expect(otherListener).not.toHaveBeenCalled();
    unsubscribe();
    unsubscribeOther();

    storage.removeItem("metro-pinned-tiles");
    second.pin(portland);
    expect(first.list()).toEqual([{ ...portland, pinnedAt: 3 }]);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("drops invalid and duplicate stored tiles", () => {
    const { store, storage } = memoryStorage();
    store.set("metro-pinned-tiles", JSON.stringify({ version: 1, tiles: [seattle, seattle, { id: "" }] }));
    const onError = vi.fn<(error: unknown) => void>();
    expect(
      createPinnedTileStore({ storage, onError })
        .list()
        .map((tile) => tile.id),
    ).toEqual(["city.seattle"]);
    expect(onError).toHaveBeenCalledOnce();
    store.set("metro-pinned-tiles", "not json");
    expect(createPinnedTileStore({ storage, onError }).list()).toEqual([]);
  });

  it("works without storage", () => {
    const store = createPinnedTileStore({ storage: null });
    store.pin(seattle);
    expect(store.get("city.seattle")?.name).toBe("Seattle");
  });
});

describe("tile launch URLs", () => {
  it("round-trips the tile id and arguments", () => {
    const url = tileLaunchUrl(seattle, "https://app.example/weather?units=c");
    expect(url).toBe("https://app.example/weather?units=c&metro-tile=city.seattle&metro-arguments=city%3Dseattle");
    expect(readTileLaunch(url)).toEqual({ id: "city.seattle", arguments: "city=seattle" });
    expect(readTileLaunch("https://app.example/")).toBeNull();
    expect(readTileLaunch("https://app.example/?metro-tile=%20bad")).toBeNull();
  });
});
