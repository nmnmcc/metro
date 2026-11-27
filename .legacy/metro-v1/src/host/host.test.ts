import { describe, expect, it, vi } from "vitest";
import { publishHostNotice, resolveLaunchTile } from "./host.js";
import type { HostNotice, LaunchTile, LiveTile } from "./host.js";

const day = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 27);
const fallback: LaunchTile = { title: "Photos", image: "/tile.png", href: "/", shape: "square" };
const live: LiveTile = {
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

describe("publishHostNotice", () => {
  const notice: HostNotice = { group: "sync", title: "Synced", body: "Done", href: "/", expiresAt: now + day };

  it("publishes active notices and clears expired ones", async () => {
    const adapter = { publish: vi.fn(), clear: vi.fn() };
    await publishHostNotice(adapter, notice, now);
    expect(adapter.publish).toHaveBeenCalledWith(notice);
    await publishHostNotice(adapter, { ...notice, expiresAt: now }, now);
    expect(adapter.clear).toHaveBeenCalledWith("sync");
  });
});
