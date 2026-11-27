/** A key that moves focus between menu items (WAI-ARIA menu pattern). */
export type MenuKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

/**
 * The index of the item that receives focus after `key`, skipping disabled items. Arrow keys wrap around.
 * Returns `-1` when no item is enabled.
 */
export function nextMenuIndex(disabled: readonly boolean[], current: number, key: MenuKey): number {
  const count = disabled.length;
  if (!disabled.includes(false)) return -1;
  const step = key === "ArrowUp" || key === "End" ? -1 : 1;
  let index =
    key === "Home" || (key === "ArrowDown" && current < 0) ? -1 : key === "End" || current < 0 ? count : current;
  for (let tries = 0; tries < count; tries++) {
    index = (index + step + count) % count;
    if (!disabled[index]) return index;
  }
  return -1;
}

/**
 * Type-ahead: the next enabled item after `current` whose label starts with `query` (case-insensitive).
 * A query of one repeated character cycles through items that start with it. Returns `-1` without a match.
 */
export function typeaheadIndex(
  labels: readonly string[],
  disabled: readonly boolean[],
  current: number,
  query: string,
): number {
  const needle = query.toLocaleLowerCase();
  const first = needle.charAt(0);
  const repeated = needle.length > 1 && needle === first.repeat(needle.length);
  const search = repeated ? first : needle;
  const count = labels.length;
  const start = repeated || needle.length === 1 ? current + 1 : current;
  for (let offset = 0; offset < count; offset++) {
    const index = (((start + offset) % count) + count) % count;
    if (!disabled[index] && (labels[index] ?? "").trim().toLocaleLowerCase().startsWith(search)) return index;
  }
  return -1;
}
