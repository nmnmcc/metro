import { describe, expect, it } from "vitest";

import { tickValues } from "./ticks.js";

describe("tickValues", () => {
  it("places a mark every interval, ends included", () => {
    expect(tickValues(0, 100, 25)).toEqual([0, 25, 50, 75, 100]);
    expect(tickValues(0, 10, 4)).toEqual([0, 4, 8, 10]);
  });
  it("avoids floating point drift", () => {
    expect(tickValues(0, 1, 0.1)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
  });
  it("keeps close marks distinct when the range starts at a large value", () => {
    const start = 1_700_000_000_000;
    expect(tickValues(start, start + 20, 5)).toEqual([start, start + 5, start + 10, start + 15, start + 20]);
  });
  it("drops marks closer than the minimum spacing", () => {
    // 100 marks on a 200 px track would sit 2 px apart; 20 px spacing keeps every 10th.
    expect(tickValues(0, 100, 1, 20 / 200)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(tickValues(0, 10, 4, 0.3)).toEqual([0, 4, 10]);
  });
  it("returns nothing for empty ranges or intervals", () => {
    expect(tickValues(0, 0, 1)).toEqual([]);
    expect(tickValues(0, 10, 0)).toEqual([]);
    expect(tickValues(0, 10, Infinity)).toEqual([]);
  });
});
