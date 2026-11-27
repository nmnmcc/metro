import { describe, expect, it } from "vitest";
import { packTileGrid } from "./pack.js";

describe("packTileGrid", () => {
  it("fills columns top to bottom in vertical orientation", () => {
    const { placements, rows, columns } = packTileGrid([{}, {}, {}, {}, {}], 2);
    expect(placements.map(({ row, column }) => [row, column])).toEqual([
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [0, 2],
    ]);
    expect([rows, columns]).toEqual([2, 3]);
  });

  it("fills rows left to right in horizontal orientation", () => {
    const { placements, rows, columns } = packTileGrid([{}, {}, {}], 2, "horizontal");
    expect(placements.map(({ row, column }) => [row, column])).toEqual([
      [0, 0],
      [0, 1],
      [1, 0],
    ]);
    expect([rows, columns]).toEqual([2, 2]);
  });

  it("packs Start-style tiles and backfills holes", () => {
    // Wide (2×1), medium, large (2×2), then two small tiles in a 4-row panel.
    const { placements } = packTileGrid(
      [{ colSpan: 2 }, {}, { rowSpan: 2, colSpan: 2 }, {}, {}],
      4,
    );
    expect(placements).toEqual([
      { row: 0, column: 0, rowSpan: 1, colSpan: 2 },
      { row: 1, column: 0, rowSpan: 1, colSpan: 1 },
      { row: 2, column: 0, rowSpan: 2, colSpan: 2 },
      { row: 1, column: 1, rowSpan: 1, colSpan: 1 },
      { row: 0, column: 2, rowSpan: 1, colSpan: 1 },
    ]);
  });

  it("clamps spans to the lane count and sanitizes invalid values", () => {
    const { placements } = packTileGrid([{ rowSpan: 5 }, { rowSpan: 0, colSpan: Number.NaN }], 3);
    expect(placements[0]).toEqual({ row: 0, column: 0, rowSpan: 3, colSpan: 1 });
    expect(placements[1]).toEqual({ row: 0, column: 1, rowSpan: 1, colSpan: 1 });
  });

  it("returns an empty packing for no items", () => {
    expect(packTileGrid([], 3)).toEqual({ placements: [], rows: 0, columns: 0 });
  });
});
