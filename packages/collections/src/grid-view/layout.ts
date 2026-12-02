import type { GridPositionRef } from "../shared/hooks.js";
import type { Cell } from "../shared/navigation.js";
import type { ItemGroup, ListViewCommonProps } from "../shared/types.js";

export interface GridViewProps<T> extends ListViewCommonProps<T> {
  /** Cell width in CSS px. The default is the measured width of the first item. */
  cellWidth?: number | undefined;
  /** Cell height in CSS px. The default is the measured height of the first item. */
  cellHeight?: number | undefined;
  /** Largest number of rows; otherwise as many rows as fit the height. */
  maxRows?: number | undefined;
  /**
   * Starts the first column on the page's start guide (`--metro-page-start`, 120 px on a wide page) and leaves the
   * same space after the last one, while the grid still pans to the window's edges. Set
   * `--metro-grid-view-start` and `--metro-grid-view-end` for other insets.
   */
  pageInset?: boolean | undefined;
  /** Makes group headers interactive (for example, to open the full section); they show a chevron. */
  onGroupHeaderClick?: ((group: ItemGroup<T>) => void) | undefined;
}

/** Props of the desktop and phone layouts, which always receive controlled selection. */
export type GridLayoutProps<T> = Omit<GridViewProps<T>, "defaultSelectedKeys"> & { gridPosition: GridPositionRef };

export interface GridGroupLayout {
  /** Index of the group's first column across the whole grid. */
  readonly startColumn: number;
  readonly columns: number;
  /** Flat index of the group's first item. */
  readonly firstItem: number;
  readonly count: number;
}

export interface GridLayout {
  readonly groups: readonly GridGroupLayout[];
  /** Total number of columns. */
  readonly columns: number;
  /** For each column, the index of the group it belongs to. */
  readonly columnGroups: readonly number[];
  /** The column (line) and row (lane) of each item in the flat list. */
  readonly cells: readonly Cell[];
}

/**
 * Desktop GridView layout: items fill each column
 * top to bottom with `rows` cells, then wrap to the next column; each group starts a new column.
 */
export function layoutGrid(counts: readonly number[], rows: number, showEmptyGroups = false): GridLayout {
  const lanes = Math.max(1, Math.floor(rows));
  const groups: GridGroupLayout[] = [];
  const columnGroups: number[] = [];
  const cells: Cell[] = [];
  let column = 0;
  let item = 0;
  counts.forEach((count, group) => {
    const columns = Math.max(showEmptyGroups ? 1 : 0, Math.ceil(count / lanes));
    groups.push({ startColumn: column, columns, firstItem: item, count });
    for (let c = 0; c < columns; c += 1) columnGroups.push(group);
    for (let i = 0; i < count; i += 1) cells.push({ line: column + Math.floor(i / lanes), lane: i % lanes });
    column += columns;
    item += count;
  });
  return { groups, columns: column, columnGroups, cells };
}

/** How many rows that fit in `available` px for cells of `size` px separated by `gap` px (at least one). */
export function fitLanes(available: number, size: number, gap: number, maximum?: number): number {
  const fit = size > 0 ? Math.floor((available + gap) / (size + gap)) : 1;
  const limit = maximum !== undefined && maximum > 0 ? Math.floor(maximum) : Number.POSITIVE_INFINITY;
  return Math.max(1, Math.min(limit, Number.isFinite(fit) ? fit : 1));
}

/** Flat index of the slot at (`column`, `row`) inside a group, clamped to the group's items. */
export function slotIndex(layout: GridLayout, group: number, column: number, row: number, rows: number): number {
  const target = layout.groups[group];
  if (!target || target.count === 0) return -1;
  const local = Math.max(0, column - target.startColumn) * Math.max(1, rows) + Math.max(0, Math.min(rows - 1, row));
  return target.firstItem + Math.min(target.count - 1, local);
}
