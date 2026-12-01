import { describe, expect, it } from "vitest";

import { fitLanes, layoutGrid, slotIndex } from "./layout.js";

describe("layoutGrid", () => {
  it("fills columns top to bottom and starts each group in a new column", () => {
    const layout = layoutGrid([5, 2, 0, 3], 2);
    expect(layout.groups).toEqual([
      { startColumn: 0, columns: 3, firstItem: 0, count: 5 },
      { startColumn: 3, columns: 1, firstItem: 5, count: 2 },
      { startColumn: 4, columns: 0, firstItem: 7, count: 0 },
      { startColumn: 4, columns: 2, firstItem: 7, count: 3 },
    ]);
    expect(layout.columns).toBe(6);
    expect(layout.columnGroups).toEqual([0, 0, 0, 1, 3, 3]);
    expect(layout.cells.slice(0, 5)).toEqual([
      { line: 0, lane: 0 },
      { line: 0, lane: 1 },
      { line: 1, lane: 0 },
      { line: 1, lane: 1 },
      { line: 2, lane: 0 },
    ]);
    expect(layout.cells[9]).toEqual({ line: 5, lane: 0 });
  });

  it("keeps a separate column for each visible empty group", () => {
    const layout = layoutGrid([0, 0, 2], 2, true);
    expect(layout.columnGroups).toEqual([0, 1, 2]);
    expect(layout.cells).toEqual([
      { line: 2, lane: 0 },
      { line: 2, lane: 1 },
    ]);
  });
});

describe("fitLanes", () => {
  it("fits rows with gaps and honors MaximumRowsOrColumns", () => {
    expect(fitLanes(440, 140, 10)).toBe(3);
    expect(fitLanes(439, 140, 10)).toBe(2);
    expect(fitLanes(10, 140, 10)).toBe(1);
    expect(fitLanes(1000, 140, 10, 4)).toBe(4);
    expect(fitLanes(1000, 140, 10, 2.5)).toBe(2);
    expect(fitLanes(1000, 0, 10)).toBe(1);
  });
});

describe("slotIndex", () => {
  it("maps a drop slot to an item index clamped to the group", () => {
    const layout = layoutGrid([5, 2], 2);
    expect(slotIndex(layout, 0, 1, 1, 2)).toBe(3);
    expect(slotIndex(layout, 0, 2, 1, 2)).toBe(4);
    expect(slotIndex(layout, 1, 3, 0, 2)).toBe(5);
    expect(slotIndex(layout, 2, 0, 0, 2)).toBe(-1);
  });
});
