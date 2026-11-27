import { describe, expect, it } from "vitest";
import { moveItem } from "./move-item.js";

describe("moveItem", () => {
  const items = ["a", "b", "c", "d"] as const;

  it("moves an item forward and backward", () => {
    expect(moveItem(items, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(items, 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("returns an unchanged copy for invalid or no-op moves", () => {
    for (const [from, to] of [
      [1, 1],
      [-1, 2],
      [0, 4],
      [0.5, 1],
    ] as const) {
      const result = moveItem(items, from, to);
      expect(result).toEqual(items);
      expect(result).not.toBe(items);
    }
  });
});
