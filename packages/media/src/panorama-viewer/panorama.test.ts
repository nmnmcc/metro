import { assert, describe, expect, it } from "vitest";

import { glideOf, headingOf, offsetOf, periodOf, turnsFor, wrap } from "./panorama.js";

describe("panorama math", () => {
  it("wraps offsets into one turn in both directions", () => {
    expect(wrap(1250, 1000)).toBe(250);
    expect(wrap(-250, 1000)).toBe(750);
    expect(wrap(5, 0)).toBe(0);
  });

  it("makes a mirrored turn twice as wide as a full 360° picture", () => {
    expect(periodOf("mirror", 2, 300)).toBe(1200);
    expect(periodOf("wrap", 2, 300)).toBe(600);
  });

  it("converts between offsets and whole-degree headings", () => {
    expect(headingOf(0, 1200)).toBe(0);
    expect(headingOf(300, 1200)).toBe(90);
    expect(headingOf(-300, 1200)).toBe(270);
    expect(headingOf(1199.9, 1200)).toBe(0);
    expect(offsetOf(90, 1200)).toBe(300);
    expect(offsetOf(-90, 1200)).toBe(900);
  });

  it("repeats enough turns to cover the view at any offset", () => {
    expect(turnsFor(800, 1200)).toBe(3);
    expect(turnsFor(2000, 600)).toBe(6);
  });

  it("slows a release to rest over a finite distance", () => {
    const glide = glideOf(1);
    assert(glide);
    expect(glideOf(0.01)).toBeNull();
    expect(glideOf(2)?.distance).toBeGreaterThan(glide.distance);
    expect(glideOf(-1)?.distance).toBeCloseTo(-glide.distance);
    expect(glide.ease(0)).toBe(0);
    expect(glide.ease(0.5)).toBeGreaterThan(0.5);
    expect(glide.ease(1)).toBe(1);
  });
});
