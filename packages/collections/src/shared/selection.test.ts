import { describe, expect, it } from "vitest";

import { applySelection, keyRange, pruneSelection, selectAll } from "./selection.js";

const order = ["a", "b", "c", "d", "e"];
const empty = { selected: [], anchor: null };

describe("keyRange", () => {
  it("returns keys between two items in either direction", () => {
    expect(keyRange(order, "b", "d")).toEqual(["b", "c", "d"]);
    expect(keyRange(order, "d", "b")).toEqual(["d", "c", "b"]);
    expect(keyRange(order, "x", "c")).toEqual(["c"]);
  });
});

describe("applySelection", () => {
  it("ignores everything in none mode", () => {
    expect(applySelection("none", empty, order, { key: "a" })).toBe(empty);
  });
  it("replaces in single mode and toggles with Ctrl or cross-slide", () => {
    const one = applySelection("single", empty, order, { key: "b" });
    expect(one.selected).toEqual(["b"]);
    expect(applySelection("single", one, order, { key: "c" }).selected).toEqual(["c"]);
    expect(applySelection("single", one, order, { key: "b" }).selected).toEqual(["b"]);
    expect(applySelection("single", one, order, { key: "b", toggle: true }).selected).toEqual([]);
  });
  it("toggles without modifiers in multiple mode and adds Shift ranges", () => {
    let state = applySelection("multiple", empty, order, { key: "a" });
    state = applySelection("multiple", state, order, { key: "c" });
    expect(state.selected).toEqual(["a", "c"]);
    state = applySelection("multiple", state, order, { key: "a" });
    expect(state.selected).toEqual(["c"]);
    state = applySelection("multiple", state, order, { key: "c" });
    expect(state.selected).toEqual([]);
    state = applySelection("multiple", state, order, { key: "b" });
    state = applySelection("multiple", state, order, { key: "d", range: true });
    expect(state).toEqual({ selected: ["b", "c", "d"], anchor: "b" });
  });
  it("follows desktop extended selection", () => {
    let state = applySelection("extended", empty, order, { key: "b" });
    state = applySelection("extended", state, order, { key: "d", range: true });
    expect(state).toEqual({ selected: ["b", "c", "d"], anchor: "b" });
    state = applySelection("extended", state, order, { key: "a", range: true });
    expect(state.selected).toEqual(["b", "a"]);
    state = applySelection("extended", state, order, { key: "e", toggle: true });
    expect(state).toEqual({ selected: ["b", "a", "e"], anchor: "e" });
    state = applySelection("extended", state, order, { key: "c", toggle: true, range: true });
    expect(state.selected).toEqual(["b", "a", "e", "d", "c"]);
    expect(applySelection("extended", state, order, { key: "c" }).selected).toEqual(["c"]);
  });
});

describe("selectAll and pruneSelection", () => {
  it("selects everything only in multi-select modes", () => {
    expect(selectAll("multiple", order, [])).toBe(order);
    expect(selectAll("extended", order, [])).toBe(order);
    expect(selectAll("single", order, ["a"])).toEqual(["a"]);
  });
  it("removes keys of deleted items and keeps the same array when nothing changed", () => {
    const selected = ["a", "c"];
    expect(pruneSelection(selected, order)).toBe(selected);
    expect(pruneSelection(["a", "x"], order)).toEqual(["a"]);
  });
});
