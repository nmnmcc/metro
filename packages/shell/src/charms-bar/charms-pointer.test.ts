import { describe, expect, it } from "vitest";

import { nextCharmsState } from "./charms-pointer.js";
import type { CharmsPointerState } from "./charms-pointer.js";

const viewport = { left: 0, top: 0, width: 1366, height: 768 };
const hidden: CharmsPointerState = { mode: "hidden" };

describe("nextCharmsState", () => {
  it("hints in the top and bottom corners of the end edge", () => {
    expect(nextCharmsState(hidden, { x: 1365, y: 0 }, viewport, "ltr")).toEqual({ mode: "hint", corner: "top" });
    expect(nextCharmsState(hidden, { x: 1365, y: 767 }, viewport, "ltr")).toEqual({ mode: "hint", corner: "bottom" });
    expect(nextCharmsState(hidden, { x: 1, y: 2 }, viewport, "rtl")).toEqual({ mode: "hint", corner: "top" });
    expect(nextCharmsState(hidden, { x: 1, y: 2 }, viewport, "ltr")).toEqual(hidden);
    expect(nextCharmsState(hidden, { x: 1365, y: 300 }, viewport, "ltr")).toEqual(hidden);
  });

  it("opens when the pointer moves along the edge and hides when it leaves", () => {
    const hint = nextCharmsState(hidden, { x: 1365, y: 0 }, viewport, "ltr");
    expect(nextCharmsState(hint, { x: 1340, y: 20 }, viewport, "ltr")).toEqual(hint);
    const open = nextCharmsState(hint, { x: 1340, y: 60 }, viewport, "ltr");
    expect(open).toEqual({ mode: "open", pointer: true });
    expect(nextCharmsState(open, { x: 1300, y: 400 }, viewport, "ltr")).toEqual(open);
    expect(nextCharmsState(open, { x: 1200, y: 400 }, viewport, "ltr")).toEqual(hidden);
    expect(nextCharmsState(hint, { x: 1000, y: 10 }, viewport, "ltr")).toEqual(hidden);
  });

  it("keeps a bar opened by keyboard or swipe when the pointer is elsewhere", () => {
    const open: CharmsPointerState = { mode: "open", pointer: false };
    expect(nextCharmsState(open, { x: 10, y: 10 }, viewport, "ltr")).toBe(open);
  });

  it("uses the rendered bar width and ignores positions beyond the viewport", () => {
    const open: CharmsPointerState = { mode: "open", pointer: true };
    expect(nextCharmsState(open, { x: 100, y: 60 }, viewport, "rtl", 110)).toBe(open);
    expect(nextCharmsState(open, { x: 111, y: 60 }, viewport, "rtl", 110)).toEqual(hidden);
    expect(nextCharmsState(open, { x: -1, y: 60 }, viewport, "rtl", 110)).toEqual(hidden);
    expect(nextCharmsState(hidden, { x: 1367, y: 1 }, viewport, "ltr")).toBe(hidden);
    expect(nextCharmsState(hidden, { x: 1365, y: -1 }, viewport, "ltr")).toBe(hidden);
  });
});
