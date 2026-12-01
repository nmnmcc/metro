/**
 * Position of an item in a laid-out collection.
 * `line` runs along the scroll axis (row of a ListView, column of a GridView); `lane` across it.
 */
export interface Cell {
  readonly line: number;
  readonly lane: number;
}

export type Move =
  | "next-line"
  | "previous-line"
  | "next-lane"
  | "previous-lane"
  | "first"
  | "last"
  | "page-next"
  | "page-previous";

function nearestLane(cells: readonly Cell[], line: number, lane: number): number {
  let best = -1;
  let distance = Number.POSITIVE_INFINITY;
  cells.forEach((cell, index) => {
    if (cell.line !== line) return;
    const d = Math.abs(cell.lane - lane);
    if (d < distance) {
      best = index;
      distance = d;
    }
  });
  return best;
}

/**
 * Resolves keyboard movement in a one- or two-dimensional collection. Line moves keep the lane (falling back to
 * the nearest lane in a shorter line, for example, the last column of a group); lane moves stay in the line; moves
 * past the edge stay put. Returns the target index or `index` when nothing moves.
 */
export function moveFocus(cells: readonly Cell[], index: number, move: Move, page = 1): number {
  if (cells.length === 0) return -1;
  const current = cells[index];
  if (!current) return 0;
  switch (move) {
    case "first":
      return 0;
    case "last":
      return cells.length - 1;
    case "next-lane":
    case "previous-lane": {
      const forward = move === "next-lane";
      let best = index;
      let gap = Number.POSITIVE_INFINITY;
      cells.forEach((cell, candidate) => {
        if (cell.line !== current.line) return;
        const d = forward ? cell.lane - current.lane : current.lane - cell.lane;
        if (d > 0 && d < gap) {
          best = candidate;
          gap = d;
        }
      });
      return best;
    }
    case "next-line":
    case "previous-line":
    case "page-next":
    case "page-previous": {
      const forward = move === "next-line" || move === "page-next";
      const step = move === "next-line" || move === "previous-line" ? 1 : Math.max(1, page);
      const lines = Array.from(new Set(cells.map((cell) => cell.line))).toSorted((a, b) => a - b);
      const position = lines.indexOf(current.line);
      const target = lines[Math.max(0, Math.min(lines.length - 1, position + (forward ? step : -step)))];
      if (target === undefined || target === current.line) return index;
      const found = nearestLane(cells, target, current.lane);
      return found < 0 ? index : found;
    }
  }
}

/** Cells of a single-lane list (ListView, or GroupedList in its list layout). */
export function listCells(count: number): Cell[] {
  return Array.from({ length: count }, (_, line) => ({ line, lane: 0 }));
}

/**
 * Cells of a wrap grid. `vertical` fills columns top to bottom (desktop GridView); otherwise rows fill along the
 * inline axis (phone GridView and the GroupedList grid layout). `lanes` is the number of rows (vertical) or columns per row.
 */
export function wrapCells(count: number, lanes: number, startLine = 0): Cell[] {
  const size = Math.max(1, Math.floor(lanes));
  return Array.from({ length: count }, (_, index) => ({
    line: startLine + Math.floor(index / size),
    lane: index % size,
  }));
}

/** Maps a key to a movement for a collection that scrolls along `axis`. Arrow keys mirror in right-to-left. */
export function keyToMove(key: string, axis: "vertical" | "horizontal", rtl: boolean): Move | null {
  const left = rtl ? "ArrowRight" : "ArrowLeft";
  const right = rtl ? "ArrowLeft" : "ArrowRight";
  switch (key) {
    case "Home":
      return "first";
    case "End":
      return "last";
    case "PageDown":
      return "page-next";
    case "PageUp":
      return "page-previous";
    case "ArrowDown":
      return axis === "vertical" ? "next-line" : "next-lane";
    case "ArrowUp":
      return axis === "vertical" ? "previous-line" : "previous-lane";
    case right:
      return axis === "vertical" ? "next-lane" : "next-line";
    case left:
      return axis === "vertical" ? "previous-lane" : "previous-line";
    default:
      return null;
  }
}

/**
 * Type-ahead: the next item (after `from`, wrapping) whose label starts with `query`. Repeating one character
 * cycles through items starting with it.
 */
export function typeahead(labels: readonly string[], from: number, query: string): number {
  const normalized = query.toLocaleLowerCase();
  if (!normalized) return -1;
  const repeated = Array.from(normalized).every((char) => char === normalized[0]);
  const search = repeated ? (normalized[0] ?? "") : normalized;
  const offset = repeated || normalized.length === 1 ? 1 : 0;
  for (let step = 0; step < labels.length; step += 1) {
    const index = (from + offset + step + labels.length) % labels.length;
    if (labels[index]?.toLocaleLowerCase().startsWith(search)) return index;
  }
  return -1;
}
