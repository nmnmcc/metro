import { describe, expect, it } from "vitest";

import { moveTileIntoGroup, moveTileToNewGroup } from "./layout.js";
import { classifySlide, pruneKeys, slideOffset, toggleKey } from "./selection.js";

describe("selection keys", () => {
  it("toggles a key in and out", () => {
    expect(toggleKey(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleKey(["a", "b"], "a")).toEqual(["b"]);
  });

  it("prunes unpinned tiles and keeps the same array otherwise", () => {
    const keys = ["a", "b"];
    expect(pruneKeys(keys, new Set(["a", "b", "c"]))).toBe(keys);
    expect(pruneKeys(keys, new Set(["b"]))).toEqual(["b"]);
  });
});

describe("classifySlide", () => {
  it("waits for 2.7 mm of movement", () => {
    expect(classifySlide(5, 6, "horizontal")).toBe("pending");
  });

  it("pans along the scroll axis", () => {
    expect(classifySlide(20, 8, "horizontal")).toBe("pan");
    expect(classifySlide(8, 20, "vertical")).toBe("pan");
  });

  it("selects across the scroll axis", () => {
    expect(classifySlide(4, 20, "horizontal")).toBe("select");
    expect(classifySlide(-20, 4, "vertical")).toBe("select");
  });

  it("leaves the selection zone once the slide turns along the axis", () => {
    expect(classifySlide(30, 20, "horizontal", { crossing: true })).toBe("none");
    expect(classifySlide(70, 50, "horizontal", { crossing: true, draggable: true })).toBe("none");
  });

  it("drags past 11 mm only when the tile can move", () => {
    expect(classifySlide(0, 50, "horizontal", { crossing: true })).toBe("select");
    expect(classifySlide(0, 50, "horizontal", { crossing: true, draggable: true })).toBe("drag");
  });

  it("follows the finger, then slows down", () => {
    expect(slideOffset(-10)).toBe(-10);
    expect(slideOffset(43)).toBe(28);
  });
});

const ids = (result: readonly { id: string; tiles: readonly { id: string }[] }[]) =>
  result.map((group) => `${group.id}:${group.tiles.map((tile) => tile.id).join("")}`);

describe("moveTileToNewGroup", () => {
  const groups = [
    { id: "a", tiles: [{ id: "1" }, { id: "2" }] },
    { id: "b", tiles: [{ id: "3" }] },
  ];

  it("starts a new group at the end", () => {
    expect(ids(moveTileToNewGroup(groups, "1", 2, "n"))).toEqual(["a:2", "b:3", "n:1"]);
  });

  it("starts a new group between groups", () => {
    expect(ids(moveTileToNewGroup(groups, "2", 1, "n"))).toEqual(["a:1", "n:2", "b:3"]);
  });

  it("removes the group it empties", () => {
    expect(ids(moveTileToNewGroup(groups, "3", 0, "n"))).toEqual(["n:3", "a:12"]);
  });

  it("leaves a lone tile where it is next to its own group", () => {
    expect(moveTileToNewGroup(groups, "3", 1, "n")).toBe(groups);
    expect(moveTileToNewGroup(groups, "3", 2, "n")).toBe(groups);
    expect(moveTileToNewGroup(groups, "9", 0, "n")).toBe(groups);
  });
});

describe("moveTileIntoGroup", () => {
  const groups = [
    { id: "a", tiles: [{ id: "1" }, { id: "2" }] },
    { id: "n", tiles: [{ id: "3" }] },
    { id: "b", tiles: [{ id: "4" }] },
  ];

  it("enters the next group at its start and the previous group at its end", () => {
    expect(ids(moveTileIntoGroup(groups, "2", 2, "start"))).toEqual(["a:1", "n:3", "b:24"]);
    expect(ids(moveTileIntoGroup(groups, "4", 0, "end"))).toEqual(["a:124", "n:3"]);
  });

  it("removes the group it empties", () => {
    expect(ids(moveTileIntoGroup(groups, "3", 2, "start"))).toEqual(["a:12", "b:34"]);
  });

  it("keeps the same groups when nothing moves", () => {
    expect(moveTileIntoGroup(groups, "1", 0, "end")).toBe(groups);
    expect(moveTileIntoGroup(groups, "1", 5, "end")).toBe(groups);
    expect(moveTileIntoGroup(groups, "9", 1, "end")).toBe(groups);
  });
});
