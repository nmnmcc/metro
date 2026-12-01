import { describe, expect, it } from "vitest";

import { moveItem } from "./collection.js";

describe("moveItem", () => {
  const list = ["a", "b", "c", "d"] as const;
  it("moves forward and backward", () => {
    expect(moveItem(list, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(list, 3, 1)).toEqual(["a", "d", "b", "c"]);
  });
  it("returns an unchanged copy for invalid moves", () => {
    for (const [from, to] of [
      [1, 1],
      [-1, 2],
      [0, 4],
      [0.5, 1],
    ] as const) {
      const result = moveItem(list, from, to);
      expect(result).toEqual(list);
      expect(result).not.toBe(list);
    }
  });
});
