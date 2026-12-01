import { describe, expect, it } from "vitest";

import { keyToMove, listCells, moveFocus, typeahead, wrapCells } from "./navigation.js";

describe("moveFocus in a list", () => {
  const cells = listCells(5);
  it("moves by line, page and to the ends", () => {
    expect(moveFocus(cells, 0, "next-line")).toBe(1);
    expect(moveFocus(cells, 0, "previous-line")).toBe(0);
    expect(moveFocus(cells, 4, "next-line")).toBe(4);
    expect(moveFocus(cells, 1, "page-next", 3)).toBe(4);
    expect(moveFocus(cells, 4, "page-previous", 3)).toBe(1);
    expect(moveFocus(cells, 2, "first")).toBe(0);
    expect(moveFocus(cells, 2, "last")).toBe(4);
    expect(moveFocus(cells, 2, "next-lane")).toBe(2);
  });
  it("handles empty collections and a missing focus", () => {
    expect(moveFocus([], 0, "next-line")).toBe(-1);
    expect(moveFocus(cells, -1, "next-line")).toBe(0);
  });
});

describe("moveFocus in a column-major grid", () => {
  // Two groups, three rows: group A has 7 items (3 columns), group B has 2 items.
  const cells = [...wrapCells(7, 3), ...wrapCells(2, 3, 3)];
  it("moves down a column and stops at its end", () => {
    expect(moveFocus(cells, 0, "next-lane")).toBe(1);
    expect(moveFocus(cells, 2, "next-lane")).toBe(2);
    expect(moveFocus(cells, 6, "next-lane")).toBe(6);
  });
  it("moves across columns to the nearest row, into the next group", () => {
    expect(moveFocus(cells, 1, "next-line")).toBe(4);
    expect(moveFocus(cells, 5, "next-line")).toBe(6);
    expect(moveFocus(cells, 6, "next-line")).toBe(7);
    expect(moveFocus(cells, 8, "previous-line")).toBe(6);
    expect(moveFocus(cells, 2, "page-next", 2)).toBe(6);
  });
});

describe("keyToMove", () => {
  it("maps arrows for each scroll axis and mirrors them in RTL", () => {
    expect(keyToMove("ArrowDown", "vertical", false)).toBe("next-line");
    expect(keyToMove("ArrowRight", "horizontal", false)).toBe("next-line");
    expect(keyToMove("ArrowRight", "horizontal", true)).toBe("previous-line");
    expect(keyToMove("ArrowDown", "horizontal", false)).toBe("next-lane");
    expect(keyToMove("PageDown", "vertical", false)).toBe("page-next");
    expect(keyToMove("a", "vertical", false)).toBeNull();
  });
});

describe("typeahead", () => {
  const labels = ["Anna", "Ben", "Bianca", "Carl", "bob"];
  it("finds the next match after the current item and wraps", () => {
    expect(typeahead(labels, 0, "b")).toBe(1);
    expect(typeahead(labels, 1, "b")).toBe(2);
    expect(typeahead(labels, 2, "bb")).toBe(4);
    expect(typeahead(labels, 4, "b")).toBe(1);
    expect(typeahead(labels, 0, "bi")).toBe(2);
    expect(typeahead(labels, -1, "a")).toBe(0);
    expect(typeahead(labels, 0, "z")).toBe(-1);
  });
});
