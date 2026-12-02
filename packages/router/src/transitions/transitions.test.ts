import { describe, expect, it } from "vitest";

import { pageTransitionTypes } from "./transitions.js";

const at = (pathname: string, index: number) => ({ pathname, state: { __TSR_index: index } });

describe("pageTransitionTypes", () => {
  it("moves forward into a new page", () => {
    expect(pageTransitionTypes(at("/", 0), at("/photo/1", 1))).toEqual(["metro-forward"]);
  });
  it("moves back when the history index shrinks", () => {
    expect(pageTransitionTypes(at("/photo/1", 1), at("/", 0))).toEqual(["metro-back"]);
  });
  it("treats a replace to another page as forward", () => {
    expect(pageTransitionTypes(at("/a", 2), at("/b", 2))).toEqual(["metro-forward"]);
  });
  it("uses the committed history position of masked locations", () => {
    const list = at("/photos", 1);
    const photo = { pathname: "/photos/1", state: {}, maskedLocation: at("/photos", 2) };
    expect(pageTransitionTypes(list, photo)).toEqual(["metro-forward"]);
    expect(pageTransitionTypes(photo, list)).toEqual(["metro-back"]);
  });
  it("keeps the page in place for search-only changes and the first render", () => {
    expect(pageTransitionTypes(at("/", 0), at("/", 1))).toBe(false);
    expect(pageTransitionTypes(undefined, at("/", 0))).toBe(false);
  });
});
