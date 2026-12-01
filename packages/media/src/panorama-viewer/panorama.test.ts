import { describe, expect, it } from "vitest";

import { frameSpeed, friction, glideDistance, headingOf, offsetOf, periodOf, turnsFor, wrap } from "./panorama.js";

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

  it("measures release speed per frame and glides a finite distance", () => {
    expect(frameSpeed(32, 16)).toBe(32);
    expect(frameSpeed(10, 0)).toBe(160);
    const distance = glideDistance(20);
    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThan((20 * friction) / (1 - friction));
    expect(glideDistance(-20)).toBeCloseTo(-distance);
  });
});
