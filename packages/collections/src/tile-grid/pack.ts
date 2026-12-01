export interface TileGridSpan {
  readonly rowSpan?: number | undefined;
  readonly colSpan?: number | undefined;
}

export interface TileGridPlacement {
  /** Zero-based row and column of the item's top start cell. */
  readonly row: number;
  readonly column: number;
  readonly rowSpan: number;
  readonly colSpan: number;
}

export interface TileGridPacking {
  readonly placements: readonly TileGridPlacement[];
  readonly rows: number;
  readonly columns: number;
}

function span(value: number | undefined, limit: number): number {
  const whole = Number.isFinite(value) ? Math.floor(value ?? 1) : 1;
  return Math.max(1, Math.min(limit, whole));
}

/**
 * In `vertical` mode (the default), fill each column from the top across `lanes` rows, then move to the next
 * column. In `horizontal` mode, fill each row across `lanes` columns, then go down. Put each item in the first
 * free space it fits in reading order. Small items fill gaps left by larger ones. Limit any span greater than
 * `lanes` to `lanes`.
 */
export function packTileGrid(
  items: readonly TileGridSpan[],
  lanes: number,
  orientation: "vertical" | "horizontal" = "vertical",
): TileGridPacking {
  const laneCount = Math.max(1, Number.isFinite(lanes) ? Math.floor(lanes) : 1);
  const occupied: boolean[][] = [];
  const free = (line: number, lane: number, lines: number, width: number): boolean => {
    for (let l = line; l < line + lines; l += 1)
      for (let c = lane; c < lane + width; c += 1) if (occupied[l]?.[c]) return false;
    return true;
  };
  const fill = (line: number, lane: number, lines: number, width: number): void => {
    for (let l = line; l < line + lines; l += 1) {
      const row = occupied[l] ?? [];
      occupied[l] = row;
      for (let c = lane; c < lane + width; c += 1) row[c] = true;
    }
  };

  // Scan lines in order and take the first lane run where the item fits. A new line is always free, so it ends.
  const place = (lineSpan: number, laneSpan: number): { line: number; lane: number } => {
    for (let line = 0; ; line += 1)
      for (let lane = 0; lane + laneSpan <= laneCount; lane += 1)
        if (free(line, lane, lineSpan, laneSpan)) return { line, lane };
  };

  let extent = 0;
  const placements = items.map((item): TileGridPlacement => {
    // Lane span runs across the wrap direction; line span runs along the growth direction.
    const laneSpan = span(orientation === "vertical" ? item.rowSpan : item.colSpan, laneCount);
    const lineSpan = span(orientation === "vertical" ? item.colSpan : item.rowSpan, Number.POSITIVE_INFINITY);
    const { line, lane } = place(lineSpan, laneSpan);
    fill(line, lane, lineSpan, laneSpan);
    extent = Math.max(extent, line + lineSpan);
    return orientation === "vertical"
      ? { row: lane, column: line, rowSpan: laneSpan, colSpan: lineSpan }
      : { row: line, column: lane, rowSpan: lineSpan, colSpan: laneSpan };
  });
  const used = placements.reduce((max, placement) => {
    const end = orientation === "vertical" ? placement.row + placement.rowSpan : placement.column + placement.colSpan;
    return Math.max(max, end);
  }, 0);
  return orientation === "vertical"
    ? { placements, rows: used, columns: extent }
    : { placements, rows: extent, columns: used };
}
