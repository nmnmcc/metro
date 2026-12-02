import { describe, expect, it } from "vitest";

import { clampRating, ratingFromPoint, starFill } from "./rating-logic.js";

describe("clampRating", () => {
  it("rounds and clamps", () => {
    expect(clampRating(3.6, 0, 5)).toBe(4);
    expect(clampRating(9, 0, 5)).toBe(5);
    expect(clampRating(-2, 0, 5)).toBe(0);
    expect(clampRating(Number.NaN, 1, 5)).toBe(1);
  });
});

describe("ratingFromPoint", () => {
  it("maps a point to the star under it", () => {
    expect(ratingFromPoint(10, 0, 100, 5, false, 0)).toBe(1);
    expect(ratingFromPoint(20, 0, 100, 5, false, 0)).toBe(1);
    expect(ratingFromPoint(21, 0, 100, 5, false, 0)).toBe(2);
    expect(ratingFromPoint(150, 0, 100, 5, false, 0)).toBe(5);
  });
  it("clears before the first star only when clearing is enabled", () => {
    expect(ratingFromPoint(0, 0, 100, 5, false, 0)).toBe(1);
    expect(ratingFromPoint(-5, 0, 100, 5, false, 0)).toBe(0);
    expect(ratingFromPoint(-5, 0, 100, 5, false, 1)).toBe(1);
  });
  it("mirrors in right-to-left layouts", () => {
    expect(ratingFromPoint(100, 0, 100, 5, true, 0)).toBe(1);
    expect(ratingFromPoint(95, 0, 100, 5, true, 0)).toBe(1);
    expect(ratingFromPoint(5, 0, 100, 5, true, 0)).toBe(5);
    expect(ratingFromPoint(105, 0, 100, 5, true, 0)).toBe(0);
  });
});

describe("starFill", () => {
  it("fills whole stars for user and tentative ratings", () => {
    expect([0, 1, 2].map((index) => starFill(index, "user", 2, 0))).toEqual([1, 1, 0]);
  });
  it("fills a fraction of a star for the average rating", () => {
    expect([0, 1, 2, 3].map((index) => starFill(index, "average", 0, 2.5))).toEqual([1, 1, 0.5, 0]);
  });
  it("leaves every star empty without a rating", () => {
    expect(starFill(0, "empty", 0, 0)).toBe(0);
  });
});
