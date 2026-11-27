import type { TileSize } from "../content/tile-content.js";

/** A tile's place in a group, in small-tile cells (a medium tile spans 2 × 2 cells). */
export interface TilePlacement {
  readonly column: number;
  readonly row: number;
  readonly columnSpan: number;
  readonly rowSpan: number;
}

export interface TileLayout {
  readonly placements: readonly TilePlacement[];
  /** Columns used, in small-tile cells. */
  readonly columns: number;
  /** Rows used, in small-tile cells. */
  readonly rows: number;
}

export interface TileLayoutOptions {
  /** Width of a band in medium tiles: 2 on Windows 8 Start (310 px), 2 or 3 on Windows Phone Start. */
  readonly bandColumns: number;
  /**
   * Height of a band in medium tiles (Windows 8: Start rows). When a tile no longer fits, the group continues in a
   * new band to the inline end. Omit for one band of unbounded height (Windows Phone).
   */
  readonly rows?: number;
}

const spans: Readonly<Record<Exclude<TileSize, "small">, readonly [number, number]>> = {
  medium: [1, 1],
  wide: [2, 1],
  large: [2, 2],
};

/**
 * Lays out a group of tiles the way Start does: in order, row by row within a band of `bandColumns` medium cells,
 * never moving a tile ahead of an earlier one; consecutive small tiles share a medium cell (2 × 2). Wide and large
 * tiles in a band narrower than they are take the whole band. With `rows`, a tile that does not fit below starts a
 * new band at the inline end (Windows 8 groups grow sideways); without, the band grows downward (Windows Phone).
 */
export function layoutTiles(sizes: readonly TileSize[], { bandColumns, rows }: TileLayoutOptions): TileLayout {
  const width = Math.max(1, Math.floor(bandColumns));
  const height = rows === undefined ? Number.POSITIVE_INFINITY : Math.max(1, Math.floor(rows));
  const bands: boolean[][][] = [[]];
  const occupied = (band: number, row: number, column: number): boolean => bands[band]?.[row]?.[column] ?? false;
  const occupy = (band: number, row: number, column: number): void => {
    const grid = bands[band] as boolean[][];
    grid[row] ??= [];
    (grid[row] as boolean[])[column] = true;
  };

  let band = 0;
  let cursor = 0; // row-major cell index in the current band; tiles never go before it
  let smallCell: { band: number; row: number; column: number; used: number } | undefined;
  const placements: TilePlacement[] = [];
  let maxColumn = 0;
  let maxRow = 0;

  const place = (columnSpan: number, rowSpan: number): { band: number; row: number; column: number } => {
    const spanColumns = Math.min(columnSpan, width);
    const spanRows = Math.min(rowSpan, Number.isFinite(height) ? height : rowSpan);
    for (;;) {
      for (let index = cursor; index < (Number.isFinite(height) ? width * height : Number.MAX_SAFE_INTEGER); index++) {
        const row = Math.floor(index / width);
        const column = index % width;
        if (row + spanRows > height) break;
        if (column + spanColumns > width) continue;
        let free = true;
        for (let r = row; r < row + spanRows && free; r++) {
          for (let c = column; c < column + spanColumns && free; c++) free = !occupied(band, r, c);
        }
        if (!free) continue;
        for (let r = row; r < row + spanRows; r++) for (let c = column; c < column + spanColumns; c++) occupy(band, r, c);
        cursor = index + spanColumns;
        return { band, row, column };
      }
      band++;
      bands.push([]);
      cursor = 0;
    }
  };

  for (const size of sizes) {
    let placement: TilePlacement;
    if (size === "small") {
      if (!smallCell || smallCell.used === 4) {
        const cell = place(1, 1);
        smallCell = { ...cell, used: 0 };
      }
      const quadrant = smallCell.used++;
      placement = {
        column: (smallCell.band * width + smallCell.column) * 2 + (quadrant % 2),
        row: smallCell.row * 2 + Math.floor(quadrant / 2),
        columnSpan: 1,
        rowSpan: 1,
      };
    } else {
      smallCell = undefined;
      const [columnSpan, rowSpan] = spans[size as Exclude<TileSize, "small">];
      const cell = place(columnSpan, rowSpan);
      placement = {
        column: (cell.band * width + cell.column) * 2,
        row: cell.row * 2,
        columnSpan: Math.min(columnSpan, width) * 2,
        rowSpan: Math.min(rowSpan, Number.isFinite(height) ? height : rowSpan) * 2,
      };
    }
    placements.push(placement);
    maxColumn = Math.max(maxColumn, placement.column + placement.columnSpan);
    maxRow = Math.max(maxRow, placement.row + placement.rowSpan);
  }
  return { placements, columns: maxColumn, rows: maxRow };
}

export type GridDirection = "left" | "right" | "up" | "down";

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The tile to move to with an arrow key: among boxes that lie in `direction` from `from`, the one whose near edge
 * is closest, preferring overlap on the cross axis, then the smallest cross-axis distance between centers.
 * Works on visual (screen) geometry, so it is correct in right-to-left layouts and across groups.
 */
export function nearestInDirection(boxes: readonly Box[], from: number, direction: GridDirection): number | undefined {
  const origin = boxes[from];
  if (!origin) return undefined;
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  const center = (box: Box): [number, number] => [box.left + box.width / 2, box.top + box.height / 2];
  const [ox, oy] = center(origin);
  let best: { index: number; score: [number, number, number] } | undefined;
  boxes.forEach((box, index) => {
    if (index === from) return;
    // Main-axis gap between the facing edges (negative when the box does not lie in that direction).
    const gap = horizontal
      ? sign > 0
        ? box.left - (origin.left + origin.width)
        : origin.left - (box.left + box.width)
      : sign > 0
        ? box.top - (origin.top + origin.height)
        : origin.top - (box.top + box.height);
    if (gap < -0.5) return;
    const overlap = horizontal
      ? Math.min(origin.top + origin.height, box.top + box.height) - Math.max(origin.top, box.top)
      : Math.min(origin.left + origin.width, box.left + box.width) - Math.max(origin.left, box.left);
    const [bx, by] = center(box);
    const cross = horizontal ? Math.abs(by - oy) : Math.abs(bx - ox);
    const score: [number, number, number] = [overlap > 0.5 ? 0 : 1, Math.max(0, gap), cross];
    if (
      !best ||
      score[0] < best.score[0] ||
      (score[0] === best.score[0] && (score[1] < best.score[1] - 0.5 || (Math.abs(score[1] - best.score[1]) <= 0.5 && score[2] < best.score[2])))
    ) {
      best = { index, score };
    }
  });
  return best?.index;
}

/** Moves the item at `from` to `to`, returning a new array. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item === undefined) return next;
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}

/** A group of tiles on Start. */
export interface StartGroup<T extends { readonly id: string }> {
  readonly id: string;
  /** Group name (desktop). */
  readonly name?: string;
  readonly tiles: readonly T[];
}

/**
 * Moves tile `id` to the position of tile `targetId` (in that tile's group), shifting the others; returns new
 * groups, or the same groups when either tile is missing.
 */
export function moveTile<T extends { readonly id: string }>(
  groups: readonly StartGroup<T>[],
  id: string,
  targetId: string,
): readonly StartGroup<T>[] {
  if (id === targetId) return groups;
  const from = groups.findIndex((group) => group.tiles.some((tile) => tile.id === id));
  const to = groups.findIndex((group) => group.tiles.some((tile) => tile.id === targetId));
  if (from < 0 || to < 0) return groups;
  const source = groups[from] as StartGroup<T>;
  const tile = source.tiles.find((entry) => entry.id === id) as T;
  if (from === to) {
    const index = source.tiles.findIndex((entry) => entry.id === id);
    const target = source.tiles.findIndex((entry) => entry.id === targetId);
    return groups.map((group, position) => (position === from ? { ...group, tiles: moveItem(group.tiles, index, target) } : group));
  }
  return groups.map((group, position) => {
    if (position === from) return { ...group, tiles: group.tiles.filter((entry) => entry.id !== id) };
    if (position !== to) return group;
    const target = group.tiles.findIndex((entry) => entry.id === targetId);
    const tiles = [...group.tiles];
    tiles.splice(target, 0, tile);
    return { ...group, tiles };
  });
}

/** Replaces one tile (e.g. after a resize) and drops groups left empty only when `prune` is set. */
export function updateTile<T extends { readonly id: string }>(
  groups: readonly StartGroup<T>[],
  id: string,
  update: (tile: T) => T | null,
): readonly StartGroup<T>[] {
  return groups.map((group) => ({
    ...group,
    tiles: group.tiles.flatMap((tile) => {
      if (tile.id !== id) return [tile];
      const next = update(tile);
      return next ? [next] : [];
    }),
  }));
}
