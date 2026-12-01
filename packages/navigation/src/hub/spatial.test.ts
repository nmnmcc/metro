import { describe, expect, it } from "vitest";

import { arrowSteps, nearestInDirection } from "./spatial.js";
import type { SpatialBox } from "./spatial.js";

const box = (left: number, top: number, width = 100, height = 100): SpatialBox => ({ left, top, width, height });

describe("nearestInDirection", () => {
  // Two columns of two items, then a third column further away.
  const boxes = [box(0, 0), box(0, 110), box(110, 0), box(110, 110), box(400, 0)];

  it("moves to the neighbour on the same row or column", () => {
    expect(nearestInDirection(box(0, 0), boxes, [1, 0])).toBe(2);
    expect(nearestInDirection(box(0, 0), boxes, [0, 1])).toBe(1);
    expect(nearestInDirection(box(110, 110), boxes, [-1, 0])).toBe(1);
    expect(nearestInDirection(box(110, 110), boxes, [0, -1])).toBe(2);
  });

  it("prefers a box in line over a closer one off to the side", () => {
    const from = box(0, 0);
    const choices = [box(150, 300), box(300, 0)];
    expect(nearestInDirection(from, choices, [1, 0])).toBe(1);
  });

  it("returns -1 when nothing lies ahead", () => {
    expect(nearestInDirection(box(400, 0), boxes, [1, 0])).toBe(-1);
    expect(nearestInDirection(box(0, 0), boxes, [0, -1])).toBe(-1);
  });

  it("skips boxes that are not drawn", () => {
    expect(nearestInDirection(box(0, 0), [box(110, 0, 0, 0), box(300, 0)], [1, 0])).toBe(1);
  });

  it("maps arrow keys to screen directions", () => {
    expect(arrowSteps["ArrowRight"]).toEqual([1, 0]);
    expect(arrowSteps["ArrowUp"]).toEqual([0, -1]);
  });
});
