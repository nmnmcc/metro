import { describe, expect, it } from "vitest";

import { clampCenter, findRing, outerRadius, edgeGap, slotAngle, stopsOf, wedgePath, zoneAt } from "./geometry.js";
import type { RadialRing } from "./geometry.js";

const size = { id: "size", label: "Font size", dial: true, items: [{ id: "11", label: "11 pt", text: "11" }] };
const root: RadialRing = {
  id: "root",
  label: "Radial menu",
  dial: false,
  items: [
    { id: "bold", label: "Bold", checked: false, onSelect: () => {} },
    null,
    { id: "font", label: "Font", onSelect: () => {}, items: [size] },
    { id: "color", label: "Color", items: [] },
  ],
};

describe("radial menu geometry", () => {
  it("puts slot 0 at the top and goes clockwise", () => {
    expect(slotAngle(0, 8)).toBe(-90);
    expect(slotAngle(2, 8)).toBe(0);
    expect(slotAngle(4, 4)).toBe(270);
  });

  it("finds the wedge under the pointer, its rim, and the center", () => {
    const center = { x: 200, y: 200 };
    expect(zoneAt({ x: 210, y: 200 }, center, 8, false)).toEqual({ kind: "center" });
    expect(zoneAt({ x: 200, y: 120 }, center, 8, false)).toEqual({ kind: "slot", slot: 0, rim: false });
    expect(zoneAt({ x: 330, y: 200 }, center, 8, false)).toEqual({ kind: "slot", slot: 2, rim: true });
    expect(zoneAt({ x: 120, y: 200 }, center, 8, false)).toEqual({ kind: "slot", slot: 6, rim: false });
  });

  it("mirrors the slots in right-to-left layouts", () => {
    expect(zoneAt({ x: 280, y: 200 }, { x: 200, y: 200 }, 8, true)).toEqual({ kind: "slot", slot: 6, rim: false });
  });

  it("gives a wedge with a command and a ring two stops and skips empty slots", () => {
    expect(stopsOf(root)).toEqual([
      { slot: 0, part: "item" },
      { slot: 2, part: "item" },
      { slot: 2, part: "more" },
      { slot: 3, part: "item" },
    ]);
  });

  it("follows a path of wedge ids and stops where it no longer matches", () => {
    expect(findRing(root, ["font"]).label).toBe("Font");
    expect(findRing(root, ["font", "size"]).dial).toBe(true);
    expect(findRing(root, ["bold"]).id).toBe("root");
  });

  it("keeps the open menu inside the window", () => {
    const min = outerRadius + edgeGap;
    expect(clampCenter({ x: 0, y: 900 }, 1000, 800)).toEqual({ x: min, y: 800 - min });
    expect(clampCenter({ x: 500, y: 400 }, 1000, 800)).toEqual({ x: 500, y: 400 });
  });

  it("draws a closed ring segment", () => {
    expect(wedgePath(-112.5, -67.5, 36, 120)).toMatch(/^M .+ A 120 120 0 0 1 .+ L .+ A 36 36 0 0 0 .+ Z$/u);
  });
});
