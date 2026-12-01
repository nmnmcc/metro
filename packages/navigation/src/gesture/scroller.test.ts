import { describe, expect, it } from "vitest";

import { sample } from "./scroller.js";

describe("sample", () => {
  const frames = [
    { offset: 0, value: 0 },
    { offset: 0.5, value: 100 },
    { offset: 1, value: 100 },
  ];

  it("interpolates linear keyframes", () => {
    expect(sample(frames, 0.25)).toBe(50);
    expect(sample(frames, 0.75)).toBe(100);
  });

  it("holds the ends", () => {
    expect(sample(frames, -1)).toBe(0);
    expect(sample(frames, 2)).toBe(100);
    expect(sample([], 0.5)).toBe(0);
  });
});
