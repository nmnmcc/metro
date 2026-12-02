import { describe, expect, it } from "vitest";

import { layoutTiles, moveItem, moveTile, nearestInDirection, updateTile } from "./layout.js";

const cells = (layout: ReturnType<typeof layoutTiles>) =>
  layout.placements.map(({ column, row, columnSpan, rowSpan }) => [column, row, columnSpan, rowSpan]);
const ids = (groups: readonly { tiles: readonly { id: string }[] }[]) =>
  groups.map((group) => group.tiles.map((tile) => tile.id));

describe("layoutTiles", () => {
  it("fills a desktop band row by row and starts a new band when full", () => {
    const layout = layoutTiles(["medium", "medium", "wide", "large", "medium"], { bandColumns: 2, rows: 4 });
    expect(cells(layout)).toEqual([
      [0, 0, 2, 2],
      [2, 0, 2, 2],
      [0, 2, 4, 2],
      [0, 4, 4, 4],
      [4, 0, 2, 2],
    ]);
    expect(layout).toMatchObject({ columns: 6, rows: 8 });
  });

  it("groups consecutive small tiles four to a medium cell", () => {
    const layout = layoutTiles(["small", "small", "small", "small", "small", "medium"], { bandColumns: 2, rows: 4 });
    expect(cells(layout)).toEqual([
      [0, 0, 1, 1],
      [1, 0, 1, 1],
      [0, 1, 1, 1],
      [1, 1, 1, 1],
      [2, 0, 1, 1],
      [0, 2, 2, 2],
    ]);
  });

  it("never moves a tile before an earlier one", () => {
    const layout = layoutTiles(["wide", "medium", "wide", "medium"], { bandColumns: 2, rows: 4 });
    expect(cells(layout)).toEqual([
      [0, 0, 4, 2],
      [0, 2, 2, 2],
      [0, 4, 4, 2],
      [0, 6, 2, 2],
    ]);
  });

  it("grows downward on the phone with three columns", () => {
    const layout = layoutTiles(["medium", "wide", "medium", "small", "wide"], { bandColumns: 3 });
    expect(cells(layout)).toEqual([
      [0, 0, 2, 2],
      [2, 0, 4, 2],
      [0, 2, 2, 2],
      [2, 2, 1, 1],
      [0, 4, 4, 2],
    ]);
    expect(layout.rows).toBe(6);
  });

  it("lets wide and large tiles take a one-column band", () => {
    expect(cells(layoutTiles(["large"], { bandColumns: 1 }))).toEqual([[0, 0, 2, 4]]);
  });

  it("uses a one-column band for an invalid column count", () => {
    expect(cells(layoutTiles(["wide", "medium"], { bandColumns: Number.NaN, rows: 1 }))).toEqual([
      [0, 0, 2, 2],
      [2, 0, 2, 2],
    ]);
  });
});

describe("nearestInDirection", () => {
  // 2 × 2 grid of 100 px tiles plus a wide tile below; a second group to the right.
  const boxes = [
    { left: 0, top: 0, width: 100, height: 100 },
    { left: 110, top: 0, width: 100, height: 100 },
    { left: 0, top: 110, width: 210, height: 100 },
    { left: 300, top: 0, width: 100, height: 100 },
    { left: 300, top: 110, width: 100, height: 100 },
  ];

  it("moves along rows and columns", () => {
    expect(nearestInDirection(boxes, 0, "right")).toBe(1);
    expect(nearestInDirection(boxes, 1, "right")).toBe(3);
    expect(nearestInDirection(boxes, 1, "down")).toBe(2);
    expect(nearestInDirection(boxes, 2, "up")).toBe(0);
    expect(nearestInDirection(boxes, 2, "right")).toBe(4);
    expect(nearestInDirection(boxes, 3, "left")).toBe(1);
  });

  it("stops at the edge", () => {
    expect(nearestInDirection(boxes, 0, "left")).toBeUndefined();
    expect(nearestInDirection(boxes, 0, "up")).toBeUndefined();
  });

  it("moves items", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });
});

describe("moveTile", () => {
  const groups = [
    { id: "a", tiles: [{ id: "1" }, { id: "2" }, { id: "3" }] },
    { id: "b", tiles: [{ id: "4" }] },
  ];

  it("moves within a group", () => {
    expect(ids(moveTile(groups, "1", "3"))).toEqual([["2", "3", "1"], ["4"]]);
    expect(ids(moveTile(groups, "3", "1"))).toEqual([["3", "1", "2"], ["4"]]);
  });

  it("moves across groups", () => {
    expect(ids(moveTile(groups, "2", "4"))).toEqual([
      ["1", "3"],
      ["2", "4"],
    ]);
  });

  it("removes the group the move empties and retains other empty groups", () => {
    const empty = { id: "empty", tiles: [] };
    const result = moveTile([...groups, empty], "4", "2");
    expect(ids(result)).toEqual([["1", "4", "2", "3"], []]);
    expect(result[1]).toBe(empty);
  });

  it("ignores unknown tiles", () => {
    expect(moveTile(groups, "9", "1")).toBe(groups);
  });

  it("updates and removes tiles", () => {
    expect(ids(updateTile(groups, "2", () => null))).toEqual([["1", "3"], ["4"]]);
    expect(updateTile(groups, "4", (tile) => ({ id: `${tile.id}!` }))[1]?.tiles[0]).toEqual({ id: "4!" });
  });
});
