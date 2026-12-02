import type { TileSize } from "../content/tile-content.js";

/** A tile's place in a group, in small-tile cells (a medium tile spans 2 × 2 cells). */
export interface TilePlacement {
  readonly column: number;
  readonly row: number;
  readonly columnSpan: number;
  readonly rowSpan: number;
}

/** Where each tile of a group goes, and the cells the group spans. */
export interface StartLayout {
  readonly placements: readonly TilePlacement[];
  /** Columns used, in small-tile cells. */
  readonly columns: number;
  /** Rows used, in small-tile cells. */
  readonly rows: number;
}

/** The band a Start group fills. */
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

/** Rounds a grid-track count to a positive integer and substitutes a default for nonfinite input. */
export function normalizeStartTracks(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : fallback;
}

/**
 * Lay a group of tiles in order, row by row, in a band `bandColumns` medium cells wide. Up to four small tiles in
 * a row share a medium cell in a 2 × 2 block. If a wide or large tile is wider than the band, it fills the band.
 * When `rows` is set, a tile that cannot fit below starts a new band at the inline end, as in Windows 8. Without
 * `rows`, the band grows down, as on Windows Phone.
 */
export function layoutTiles(sizes: readonly TileSize[], { bandColumns, rows }: TileLayoutOptions): StartLayout {
  const width = normalizeStartTracks(bandColumns, 1);
  const height = normalizeStartTracks(rows ?? Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const bands: boolean[][][] = [[]];
  const occupied = (band: number, row: number, column: number): boolean => bands[band]?.[row]?.[column] ?? false;
  const occupy = (band: number, row: number, column: number): void => {
    const grid = (bands[band] ??= []);
    const cells = (grid[row] ??= []);
    cells[column] = true;
  };

  let band = 0;
  // Row-major cell index in the current band; tiles never go before it.
  let cursor = 0;
  let smallCell: { band: number; row: number; column: number; used: number } | undefined;
  const placements: TilePlacement[] = [];
  let maxColumn = 0;
  let maxRow = 0;

  const place = (columnSpan: number, rowSpan: number): { band: number; row: number; column: number } => {
    const spanColumns = Math.min(columnSpan, width);
    const spanRows = Math.min(rowSpan, height);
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
        for (let r = row; r < row + spanRows; r++)
          for (let c = column; c < column + spanColumns; c++) occupy(band, r, c);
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
      const [columnSpan, rowSpan] = spans[size];
      const cell = place(columnSpan, rowSpan);
      placement = {
        column: (cell.band * width + cell.column) * 2,
        row: cell.row * 2,
        columnSpan: Math.min(columnSpan, width) * 2,
        rowSpan: Math.min(rowSpan, height) * 2,
      };
    }
    placements.push(placement);
    maxColumn = Math.max(maxColumn, placement.column + placement.columnSpan);
    maxRow = Math.max(maxRow, placement.row + placement.rowSpan);
  }
  return { placements, columns: maxColumn, rows: maxRow };
}

/** An arrow key's direction on screen. */
export type GridDirection = "left" | "right" | "up" | "down";

/** A tile's box on screen, in CSS px. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Find the next tile for an arrow key. Look at boxes in `direction` from `from`. Prefer one that overlaps across
 * the other axis, then the closest near edge, then the shortest distance between centers on the other axis. Use
 * screen positions so this works in right-to-left layouts and across groups.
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
      (score[0] === best.score[0] &&
        (score[1] < best.score[1] - 0.5 || (Math.abs(score[1] - best.score[1]) <= 0.5 && score[2] < best.score[2])))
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
 * Moves tile `id` to the position of tile `targetId` (in that tile's group), shifting the others. A group left
 * with no tiles is removed. Returns the same groups when either tile is missing.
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
  const source = groups[from];
  const tile = source?.tiles.find((entry) => entry.id === id);
  if (!source || !tile) return groups;
  if (from === to) {
    const index = source.tiles.findIndex((entry) => entry.id === id);
    const target = source.tiles.findIndex((entry) => entry.id === targetId);
    return groups.map((group, position) =>
      position === from ? { ...group, tiles: moveItem(group.tiles, index, target) } : group,
    );
  }
  return groups.flatMap((group, position) => {
    if (position === from) {
      const tiles = group.tiles.filter((entry) => entry.id !== id);
      return tiles.length > 0 ? [{ ...group, tiles }] : [];
    }
    if (position !== to) return [group];
    const target = group.tiles.findIndex((entry) => entry.id === targetId);
    const tiles = [...group.tiles];
    tiles.splice(target, 0, tile);
    return [{ ...group, tiles }];
  });
}

/** Replaces one tile (for example, after a resize), or removes it when `update` returns `null`. Empty groups stay. */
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

/** Where a dragged tile lands: in another tile's place, or in a new group inserted at `newGroup` among the groups. */
export type StartDropTarget = { readonly tile: string } | { readonly newGroup: number };

/**
 * Moves tile `id` into a new group `groupId`, inserted before the group at `index` (`groups.length` adds it at the
 * end). A group left with no tiles is removed, as on Start. Returns the same groups when the tile is missing, or
 * when it is already alone in a group at that place.
 */
export function moveTileToNewGroup<T extends { readonly id: string }>(
  groups: readonly StartGroup<T>[],
  id: string,
  index: number,
  groupId: string,
): readonly StartGroup<T>[] {
  const from = groups.findIndex((group) => group.tiles.some((tile) => tile.id === id));
  const source = groups[from];
  const tile = source?.tiles.find((entry) => entry.id === id);
  if (!source || !tile) return groups;
  const at = Math.max(0, Math.min(groups.length, Math.floor(index)));
  if (source.tiles.length === 1 && (at === from || at === from + 1)) return groups;
  const remaining = source.tiles.filter((entry) => entry.id !== id);
  const next: StartGroup<T>[] = groups.map((group) => (group === source ? { ...group, tiles: remaining } : group));
  next.splice(at, 0, { id: groupId, tiles: [tile] });
  return remaining.length > 0 ? next : next.filter((group) => group.id !== source.id || group.tiles.length > 0);
}

/**
 * Moves tile `id` to the start or end of the group at `index`, as when it leaves a group of its own by keyboard. A
 * group left with no tiles is removed. Returns the same groups when the tile or the group is missing, or when the
 * tile is already in that group.
 */
export function moveTileIntoGroup<T extends { readonly id: string }>(
  groups: readonly StartGroup<T>[],
  id: string,
  index: number,
  edge: "start" | "end",
): readonly StartGroup<T>[] {
  const source = groups.find((group) => group.tiles.some((tile) => tile.id === id));
  const tile = source?.tiles.find((entry) => entry.id === id);
  const target = groups[index];
  if (!source || !tile || !target || target === source) return groups;
  return groups.flatMap((group) => {
    if (group === source) {
      const tiles = group.tiles.filter((entry) => entry.id !== id);
      return tiles.length > 0 ? [{ ...group, tiles }] : [];
    }
    if (group !== target) return [group];
    return [{ ...group, tiles: edge === "start" ? [tile, ...group.tiles] : [...group.tiles, tile] }];
  });
}
