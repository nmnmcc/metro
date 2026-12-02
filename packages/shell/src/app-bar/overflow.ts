/** One command measured for overflow. */
export interface MeasuredCommand {
  readonly width: number;
  /** Separators never start or end a visible group and do not count toward `maxVisible`. */
  readonly separator?: boolean;
}

export interface OverflowInput {
  /** Inline size available for commands (CSS px). */
  readonly available: number;
  /** Commands at the start edge (selection and other contextual commands), in order. */
  readonly start?: readonly MeasuredCommand[];
  /** Commands at the end edge, in order. */
  readonly end?: readonly MeasuredCommand[];
  /** Commands that never move into the menu, laid out after `end` (the create command at the far end edge). */
  readonly pinned?: readonly MeasuredCommand[];
  /** Inline size of the "…" button. */
  readonly more: number;
  /** Whether the "…" button is shown even when everything fits (phone bars, or a bar with menu items). */
  readonly moreAlways?: boolean;
  /** Gap between commands. */
  readonly gap?: number;
  /** Most commands (start + end + pinned, separators excluded) the bar may show. Phones show four. */
  readonly maxVisible?: number;
}

export interface OverflowLayout {
  /** Number of commands that stay on the start edge of the bar. */
  readonly start: number;
  /** Number of leading end commands that stay in the bar; the rest move into the "…" menu, in order. */
  readonly end: number;
  /** Whether the "…" button is shown. */
  readonly more: boolean;
}

const count = (commands: readonly MeasuredCommand[], visible: number): number =>
  commands.slice(0, visible).filter((command) => !command.separator).length;

/** Drops separators left dangling at the end of a visible group. */
const trim = (commands: readonly MeasuredCommand[], visible: number): number => {
  let result = visible;
  while (result > 0 && commands[result - 1]?.separator) result -= 1;
  return result;
};

/**
 * Decides which commands fit in an app bar. End-edge commands that do not fit move into the "…" menu
 * starting from the last one and keep their order; start-edge commands move only after every end-edge
 * command has moved; pinned commands always stay. A separator never ends a visible group.
 */
export function fitCommands({
  available,
  start = [],
  end = [],
  pinned = [],
  more,
  moreAlways = false,
  gap = 0,
  maxVisible = Number.POSITIVE_INFINITY,
}: OverflowInput): OverflowLayout {
  const span = (commands: readonly MeasuredCommand[], visible: number): number =>
    commands.slice(0, visible).reduce((total, command) => total + command.width + gap, 0);
  const fits = (s: number, e: number, withMore: boolean): boolean =>
    span(start, s) + span(end, e) + span(pinned, pinned.length) + (withMore ? more + gap : 0) <=
      available + gap + 0.5 && count(start, s) + count(end, e) + count(pinned, pinned.length) <= maxVisible;

  let s = trim(start, start.length);
  let e = trim(end, end.length);
  if (!moreAlways && fits(s, e, false)) return { start: s, end: e, more: false };
  while (e > 0 && !fits(s, e, true)) e = trim(end, e - 1);
  if (e === 0) {
    while (s > 0 && !fits(s, 0, true)) s = trim(start, s - 1);
  }
  return { start: s, end: e, more: true };
}
