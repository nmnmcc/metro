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
