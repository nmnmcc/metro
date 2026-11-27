/** Pure selection, type-to-find and dropdown layout logic shared by `Select`, `WheelPicker` and the date/time pickers. */

/** Characters typed within this many ms extend the current search; a longer pause starts a new one. */
export const typeaheadTimeout = 1000;

/** The desktop dropdown shows at most nine options, four on each side of the selected one, and scrolls beyond. */
export const dropdownMaxItems = 9;
export const dropdownMaxItemsPerSide = 4;

/** The phone field expands in place for this many options or fewer; more open the full-screen picker page. */
export const inlineLimit = 5;

export interface TypeaheadState {
  readonly query: string;
  readonly time: number;
}

export interface TypeaheadResult {
  readonly state: TypeaheadState;
  /** Index of the matching option, or -1. */
  readonly index: number;
}

/**
 * Type-to-find. A new search starts after the current option, so pressing the same letter repeatedly cycles
 * through the options that start with it; continued typing within the timeout refines the match. Matching is a
 * case- and accent-insensitive prefix comparison in the given locale. Disabled options are skipped.
 */
export function typeahead(
  labels: readonly string[],
  key: string,
  current: number,
  previous: TypeaheadState | null,
  now: number,
  options: {
    readonly locale?: string | undefined;
    readonly disabled?: (index: number) => boolean;
  } = {},
): TypeaheadResult {
  const fresh = !previous || now - previous.time > typeaheadTimeout;
  const typed = fresh ? key : previous.query + key;
  // Repeating one character (e.g. "aaa") cycles through options starting with it.
  const repeated = typed.length > 1 && [...typed].every((character) => character === typed[0]);
  const query = repeated ? key : typed;
  const state = { query: typed, time: now };
  const count = labels.length;
  if (count === 0) return { state, index: -1 };
  const collator = new Intl.Collator(options.locale, {
    sensitivity: "base",
    usage: "search",
  });
  const matches = (label: string): boolean =>
    label.length >= query.length && collator.compare(label.slice(0, query.length), query) === 0;
  // A fresh or cycling search starts after the current option; refining keeps the current option if it still matches.
  const start = fresh || repeated ? current + 1 : Math.max(current, 0);
  for (let offset = 0; offset < count; offset++) {
    const index = (((start + offset) % count) + count) % count;
    if (options.disabled?.(index)) continue;
    if (matches(labels[index] ?? "")) return { state, index };
  }
  return { state, index: -1 };
}

/** Whether a keyboard event carries a printable character for type-to-find. */
export function isPrintableKey(event: {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
}): boolean {
  return event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;
}

/** Next enabled index from `from` moving by `delta` (no wrap). Returns `from` when nothing is enabled that way. */
export function nextEnabled(count: number, from: number, delta: number, disabled: (index: number) => boolean): number {
  let index = from;
  for (let step = 0; step < count; step++) {
    const next = index + Math.sign(delta);
    if (next < 0 || next >= count) break;
    index = next;
    if (!disabled(index)) return index;
  }
  return disabled(from) ? -1 : from;
}

/** First (`edge = 1`) or last (`edge = -1`) enabled index, or -1. */
export function edgeEnabled(count: number, edge: 1 | -1, disabled: (index: number) => boolean): number {
  for (let step = 0; step < count; step++) {
    const index = edge === 1 ? step : count - 1 - step;
    if (!disabled(index)) return index;
  }
  return -1;
}

/** Moves a page (`size` options) and lands on the nearest enabled option in that direction. */
export function pageEnabled(count: number, from: number, delta: number, disabled: (index: number) => boolean): number {
  const target = Math.min(Math.max(from + delta, 0), count - 1);
  if (!disabled(target)) return target;
  const forward = nextEnabled(count, target, Math.sign(delta), disabled);
  if (forward !== target && forward !== -1) return forward;
  return nextEnabled(count, target, -Math.sign(delta), disabled);
}

export interface DropdownInput {
  /** Top of the closed field relative to the viewport, and its height. */
  readonly fieldTop: number;
  readonly fieldHeight: number;
  /** Height of each option row. */
  readonly itemHeights: readonly number[];
  /** Option to align over the field (the selected one), or -1 for the first. */
  readonly anchorIndex: number;
  readonly viewportHeight: number;
  /** Vertical padding inside the dropdown border (top and bottom each). */
  readonly inset: number;
}

export interface DropdownLayout {
  /** Dropdown top relative to the field's top (negative when it opens upward over the field). */
  readonly offset: number;
  /** Outer height of the dropdown. */
  readonly height: number;
  /** Scroll position of the option list. */
  readonly scrollTop: number;
}

/**
 * Metro desktop dropdown placement: the dropdown opens over the field, expanding up and down in place so the
 * selected option sits exactly where the field's value was. It shows up to four options on each side (nine in
 * all) and scrolls the rest. Near a viewport edge it shows fewer options on that side (the list scrolls) so the
 * selected option stays over the field; only when the viewport cannot otherwise show enough options does the
 * dropdown shift, as a short list must show all of its options.
 */
export function dropdownLayout(input: DropdownInput): DropdownLayout {
  const { fieldHeight, itemHeights, viewportHeight, inset } = input;
  const count = itemHeights.length;
  const fieldTop = Math.min(Math.max(input.fieldTop, 0), Math.max(viewportHeight - fieldHeight, 0));
  if (count === 0) return { offset: 0, height: fieldHeight, scrollTop: 0 };
  const anchor = input.anchorIndex >= 0 && input.anchorIndex < count ? input.anchorIndex : 0;
  const height = (index: number): number => itemHeights[index] ?? 0;
  const prefix = [0];
  for (const value of itemHeights) prefix.push((prefix.at(-1) ?? 0) + value);
  const span = (from: number, to: number): number => (prefix[to + 1] ?? 0) - (prefix[from] ?? 0);
  const wanted = Math.min(dropdownMaxItems, count);
  const top = inset;
  const bottom = viewportHeight - inset;

  // Selected option centred on the field (kept inside the viewport).
  const anchorTop = Math.min(
    Math.max(fieldTop + fieldHeight / 2 - height(anchor) / 2, top),
    Math.max(bottom - height(anchor), top),
  );
  let first = anchor;
  let last = anchor;
  let roomAbove = anchorTop - top;
  let roomBelow = bottom - (anchorTop + height(anchor));
  const size = (): number => last - first + 1;
  while (first > 0 && anchor - first < dropdownMaxItemsPerSide && size() < wanted && height(first - 1) <= roomAbove) {
    roomAbove -= height(first - 1);
    first--;
  }
  while (
    last < count - 1 &&
    last - anchor < dropdownMaxItemsPerSide &&
    size() < wanted &&
    height(last + 1) <= roomBelow
  ) {
    roomBelow -= height(last + 1);
    last++;
  }
  // Fill toward nine with whatever room remains on either side.
  while (size() < wanted) {
    if (last < count - 1 && height(last + 1) <= roomBelow) {
      roomBelow -= height(last + 1);
      last++;
    } else if (first > 0 && height(first - 1) <= roomAbove) {
      roomAbove -= height(first - 1);
      first--;
    } else break;
  }
  let listTop = anchorTop - span(first, anchor - 1);
  // Still short of options: grow (below first, then above) as far as the viewport allows and shift to fit.
  const capacity = bottom - top;
  while (size() < wanted) {
    if (last < count - 1 && span(first, last + 1) <= capacity) last++;
    else if (first > 0 && span(first - 1, last) <= capacity) {
      first--;
      listTop -= height(first);
    } else break;
  }
  const listHeight = span(first, last);
  listTop = Math.min(Math.max(listTop, top), Math.max(bottom - listHeight, top));
  return {
    offset: listTop - inset - fieldTop,
    height: listHeight + inset * 2,
    scrollTop: prefix[first] ?? 0,
  };
}

/** Resolves a BCP 47 language tag: the explicit one, else the document language, else the browser's. */
export function resolveLocale(locale?: string): string {
  if (locale) return locale;
  if (typeof document !== "undefined" && document.documentElement.lang) return document.documentElement.lang;
  if (typeof navigator !== "undefined" && navigator.language) return navigator.language;
  return "en";
}
