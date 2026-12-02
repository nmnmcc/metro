import { describe, expect, it } from "vitest";

import {
  clampPosition,
  exponentialEaseInOut,
  flick,
  flickProgress,
  indexAt,
  numberRange,
  positionFor,
  releaseVelocity,
  restingPosition,
  stepIndex,
  visibleSlots,
  wheelMetrics,
  wrap,
} from "./wheel-math.js";

describe("numberRange", () => {
  it("includes the upper bound even when the supplied step is negative", () => {
    expect(numberRange(0, 15, -5)).toEqual([0, 5, 10, 15]);
  });

  it("rejects invalid bounds and steps and stops when the next number rounds to the same value", () => {
    expect(numberRange(0, Infinity)).toEqual([]);
    expect(numberRange(2, 5, 0)).toEqual([]);
    expect(numberRange(2, 5, Infinity)).toEqual([]);
    expect(numberRange(2, 5, Number.EPSILON)).toEqual([2]);
  });
});

describe("wrap", () => {
  it("wraps negative and large indices", () => {
    expect(wrap(-1, 12)).toBe(11);
    expect(wrap(12, 12)).toBe(0);
    expect(wrap(25, 12)).toBe(1);
    expect(wrap(3, 0)).toBe(0);
  });
});

describe("positions", () => {
  it("clamps only bounded wheels", () => {
    expect(clampPosition(-3, 5, false)).toBe(0);
    expect(clampPosition(9, 5, false)).toBe(4);
    expect(clampPosition(-3, 5, true)).toBe(-3);
  });
  it("reads the item on the selection line", () => {
    expect(indexAt(11.6, 12, true)).toBe(0);
    expect(indexAt(-0.4, 12, true)).toBe(0);
    expect(indexAt(-1.2, 12, true)).toBe(11);
    expect(indexAt(7.7, 5, false)).toBe(4);
  });
  it("takes the shorter way round a looping wheel", () => {
    expect(positionFor(0, 11, 12, true)).toBe(12);
    expect(positionFor(11, 12, 12, true)).toBe(11);
    expect(positionFor(5, 24, 12, true)).toBe(29);
    expect(positionFor(3, 40, 5, false)).toBe(3);
  });
  it("steps with wrap or stop", () => {
    expect(stepIndex(11, 1, 12, true)).toBe(0);
    expect(stepIndex(0, -1, 12, true)).toBe(11);
    expect(stepIndex(0, -1, 2, false)).toBe(0);
    expect(stepIndex(1, 5, 2, false)).toBe(1);
  });
});

describe("visibleSlots", () => {
  it("repeats items around a looping wheel", () => {
    const slots = visibleSlots(0, 3, 2, true);
    expect(slots.map((slot) => slot.index)).toEqual([1, 2, 0, 1, 2]);
    expect(slots.map((slot) => slot.distance)).toEqual([-2, -1, 0, 1, 2]);
  });
  it("leaves bounded wheels blank past their ends", () => {
    expect(visibleSlots(0.5, 2, 2, false).map((slot) => slot.index)).toEqual([0, 1]);
  });
  it("is empty without items", () => {
    expect(visibleSlots(0, 0, 3, true)).toEqual([]);
  });
});

describe("flick physics", () => {
  it("parks slow releases immediately", () => {
    expect(flick(wheelMetrics.parkingSpeed)).toEqual({
      distance: 0,
      duration: 0,
    });
  });
  it("decays velocity geometrically until the parking speed", () => {
    const { distance, duration } = flick(1000);
    const seconds = Math.log(80 / 1000) / Math.log(0.2);
    expect(duration).toBeCloseTo(seconds * 1000, 6);
    expect(distance).toBeCloseTo((1000 * (0.2 ** seconds - 1)) / Math.log(0.2), 6);
    expect(flick(-1000).distance).toBeCloseTo(-distance, 6);
  });
  it("caps the speed", () => {
    expect(flick(9000)).toEqual(flick(4000));
  });
  it("covers the whole distance by the end of the flick", () => {
    const { duration } = flick(2000);
    expect(flickProgress(0, duration)).toBeCloseTo(0, 10);
    expect(flickProgress(1, duration)).toBeCloseTo(1, 10);
    expect(flickProgress(0.5, duration)).toBeGreaterThan(0.5);
    expect(flickProgress(0.5, 0)).toBe(1);
  });
  it("settles on a whole cell", () => {
    expect(restingPosition(3.2, 4.6, 12, true)).toBe(8);
    expect(restingPosition(1, 40, 5, false)).toBe(4);
  });
});

describe("easing and velocity", () => {
  it("eases in and out symmetrically", () => {
    expect(exponentialEaseInOut(0)).toBe(0);
    expect(exponentialEaseInOut(1)).toBe(1);
    expect(exponentialEaseInOut(0.5)).toBeCloseTo(0.5, 10);
    expect(exponentialEaseInOut(0.25) + exponentialEaseInOut(0.75)).toBeCloseTo(1, 10);
  });
  it("measures the release velocity over the last 100 ms", () => {
    const samples = [
      { time: 0, value: 0 },
      { time: 200, value: 10 },
      { time: 250, value: 30 },
      { time: 300, value: 60 },
    ];
    expect(releaseVelocity(samples)).toBeCloseTo(500, 6);
    expect(releaseVelocity(samples, 401)).toBe(0);
    expect(releaseVelocity([])).toBe(0);
    expect(releaseVelocity([{ time: 0, value: 0 }])).toBe(0);
  });
});
