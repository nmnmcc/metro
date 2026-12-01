/**
 * Metro selection modes of selectable collections.
 * - `none`: items cannot be selected (item click may still be enabled).
 * - `single`: one item at a time.
 * - `multiple`: tap, click or Space toggles items without a modifier.
 * - `extended`: click selects one item; Ctrl toggles, Shift selects a range (desktop list behavior).
 */
export type SelectionMode = "none" | "single" | "multiple" | "extended";

export interface SelectionGesture {
  /** The item the user acted on. */
  readonly key: string;
  /** Ctrl (or ⌘) held: toggle without clearing. */
  readonly toggle?: boolean;
  /** Shift held: select the range from the anchor. */
  readonly range?: boolean;
}

export interface SelectionState {
  readonly selected: readonly string[];
  /** Start of a Shift range (the last item acted on without Shift). */
  readonly anchor: string | null;
}

/** Keys from `from` to `to` (inclusive) in the order shown. */
export function keyRange(order: readonly string[], from: string, to: string): string[] {
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start < 0 || end < 0) return end < 0 ? [] : [to];
  return start <= end ? order.slice(start, end + 1) : order.slice(end, start + 1).toReversed();
}

function union(a: readonly string[], b: readonly string[]): string[] {
  const seen = new Set(a);
  return [...a, ...b.filter((key) => !seen.has(key))];
}

/**
 * Applies a click, tap, cross-slide or Space press to the selection, following Metro list semantics:
 * single mode replaces (Ctrl or a cross-slide toggles); multiple mode toggles; extended mode replaces, toggles
 * with Ctrl and selects ranges with Shift (Ctrl+Shift adds the range).
 */
export function applySelection(
  mode: SelectionMode,
  state: SelectionState,
  order: readonly string[],
  { key, toggle = false, range = false }: SelectionGesture,
): SelectionState {
  const { selected, anchor } = state;
  const has = selected.includes(key);
  switch (mode) {
    case "none":
      return state;
    case "single":
      if (toggle) return { selected: has ? [] : [key], anchor: key };
      return { selected: [key], anchor: key };
    case "multiple":
      if (range && anchor !== null) return { selected: union(selected, keyRange(order, anchor, key)), anchor };
      return { selected: has ? selected.filter((item) => item !== key) : [...selected, key], anchor: key };
    case "extended":
      if (range && anchor !== null) {
        const span = keyRange(order, anchor, key);
        return { selected: toggle ? union(selected, span) : span, anchor };
      }
      if (toggle) return { selected: has ? selected.filter((item) => item !== key) : [...selected, key], anchor: key };
      return { selected: [key], anchor: key };
  }
}

/** Every selectable key, for Ctrl+A in multiple and extended modes. */
export function selectAll(
  mode: SelectionMode,
  order: readonly string[],
  selected: readonly string[],
): readonly string[] {
  return mode === "multiple" || mode === "extended" ? order : selected;
}

/** Drops keys that are no longer in the collection, keeping the original order. */
export function pruneSelection(selected: readonly string[], order: readonly string[]): readonly string[] {
  const present = new Set(order);
  return selected.every((key) => present.has(key)) ? selected : selected.filter((key) => present.has(key));
}
