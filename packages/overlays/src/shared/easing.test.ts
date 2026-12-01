import { describe, expect, it } from "vitest";

import { exponentialInOut } from "./easing.js";

const points = (easing: string): number[] => easing.slice("linear(".length, -1).split(", ").map(Number);

describe("exponentialInOut", () => {
  it("starts at 0, ends at 1 and passes the midpoint at one half", () => {
    const values = points(exponentialInOut(2, 24));
    expect(values).toHaveLength(25);
    expect(values[0]).toBe(0);
    expect(values[12]).toBeCloseTo(0.5, 4);
    expect(values[24]).toBe(1);
  });

  it("is monotonic and symmetric about the midpoint", () => {
    const values = points(exponentialInOut(2, 24));
    const reversed = values.toReversed();
    expect(values).toEqual(values.toSorted((a, b) => a - b));
    expect(values.map((value, index) => Number((value + Number(reversed[index])).toFixed(3)))).toEqual(
      values.map(() => 1),
    );
  });

  it("eases in: the first quarter covers less than a quarter of the distance", () => {
    expect(points(exponentialInOut(2, 4))[1]).toBeLessThan(0.25);
  });
});
