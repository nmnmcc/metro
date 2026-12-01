/** The range a splitter's value stays in. */
export interface SplitLimits {
  readonly min: number;
  readonly max: number;
}

/** What an arrow key needs to know to move a splitter. */
export interface SplitKeyOptions extends SplitLimits {
  /** How far one key press moves the splitter. */
  readonly step: number;
  /** `vertical` bars move with Left and Right, `horizontal` bars with Up and Down. */
  readonly orientation: "vertical" | "horizontal";
  /** +1 when moving the bar right or down grows the primary pane, -1 when it shrinks it. */
  readonly sign: 1 | -1;
}

/** Keeps a value inside the limits. */
export function clampSplit(value: number, { min, max }: SplitLimits): number {
  return Math.min(Math.max(min, max), Math.max(min, value));
}

/**
 * The value after a key press, or null when the key does not move the splitter. Arrow keys move the bar on screen
 * by `step`; Home gives the primary pane its smallest size and End its largest.
 */
export function keySplit(key: string, value: number, options: SplitKeyOptions): number | null {
  const { step, orientation, sign } = options;
  if (key === "Home") return clampSplit(options.min, options);
  if (key === "End") return clampSplit(options.max, options);
  const forward = orientation === "vertical" ? "ArrowRight" : "ArrowDown";
  const backward = orientation === "vertical" ? "ArrowLeft" : "ArrowUp";
  if (key === forward) return clampSplit(value + sign * step, options);
  if (key === backward) return clampSplit(value - sign * step, options);
  return null;
}
