import { describe, expect, it } from "vitest";

import { launchTileFreshness, resolveLaunchTile } from "./launch-tile.js";
import type { LaunchTile, LiveLaunchTile } from "./launch-tile.js";

const day = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 27);
const fallback: LaunchTile = { title: "Photos", image: "/tile.png", href: "/", shape: "square" };
const live: LiveLaunchTile = {
  title: "3 new photos",
  image: "/live.png",
  href: "/recent",
  shape: "wide",
  updatedAt: now - day,
  expiresAt: now + day,
};

describe("resolveLaunchTile", () => {
  it("uses a fresh live tile when enabled", () => {
    expect(resolveLaunchTile(fallback, live, { enabled: true, publicSurface: false, now })).toBe(live);
  });

  it("keeps a tile updated exactly a week ago", () => {
    const tile = { ...live, updatedAt: now - launchTileFreshness };
    expect(resolveLaunchTile(fallback, tile, { enabled: true, publicSurface: false, now })).toBe(tile);
  });

  it("shows private tiles on personal surfaces", () => {
    const tile = { ...live, private: true };
    expect(resolveLaunchTile(fallback, tile, { enabled: true, publicSurface: false, now })).toBe(tile);
  });

  it.each([
    ["disabled", live, { enabled: false }],
    ["missing", undefined, {}],
    ["expired", { ...live, expiresAt: now }, {}],
    ["older than a week", { ...live, updatedAt: now - 8 * day }, {}],
    ["from the future", { ...live, updatedAt: now + 1 }, {}],
    ["private on a public surface", { ...live, private: true }, { publicSurface: true }],
  ])("falls back when the live tile is %s", (_, tile, options) => {
    expect(resolveLaunchTile(fallback, tile, { enabled: true, publicSurface: false, now, ...options })).toBe(fallback);
  });
});
