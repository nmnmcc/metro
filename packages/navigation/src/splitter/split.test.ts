import { describe, expect, it } from "vitest";

import { clampSplit, keySplit } from "./split.js";

const options = { min: 20, max: 60, step: 5, orientation: "vertical", sign: 1 } as const;

describe("clampSplit", () => {
  it("keeps values inside the limits", () => {
    expect(clampSplit(10, options)).toBe(20);
    expect(clampSplit(70, options)).toBe(60);
    expect(clampSplit(42, options)).toBe(42);
  });
});

describe("keySplit", () => {
  it("moves the bar on screen with the arrow keys along its axis", () => {
    expect(keySplit("ArrowRight", 40, options)).toBe(45);
    expect(keySplit("ArrowLeft", 40, options)).toBe(35);
    expect(keySplit("ArrowDown", 40, options)).toBeNull();
    expect(keySplit("ArrowDown", 40, { ...options, orientation: "horizontal" })).toBe(45);
    expect(keySplit("ArrowUp", 40, { ...options, orientation: "horizontal" })).toBe(35);
  });

  it("shrinks the primary pane when it lies after the bar", () => {
    expect(keySplit("ArrowRight", 40, { ...options, sign: -1 })).toBe(35);
    expect(keySplit("ArrowLeft", 40, { ...options, sign: -1 })).toBe(45);
  });

  it("goes to the limits with Home and End", () => {
    expect(keySplit("Home", 40, options)).toBe(20);
    expect(keySplit("End", 40, options)).toBe(60);
  });

  it("stops at the limits", () => {
    expect(keySplit("ArrowRight", 58, options)).toBe(60);
    expect(keySplit("ArrowLeft", 22, options)).toBe(20);
  });

  it("ignores other keys", () => {
    expect(keySplit("Enter", 40, options)).toBeNull();
    expect(keySplit("a", 40, options)).toBeNull();
  });
});
