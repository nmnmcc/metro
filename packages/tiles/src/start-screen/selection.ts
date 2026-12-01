/** At 96 CSS px per inch, 2.7 mm of movement tells a tap from a pan, a cross-slide or a drag. */
export const SLIDE_THRESHOLD = 10.2;
/** A cross-slide past 11 mm leaves the selection zone and picks the tile up to drag it. */
export const SLIDE_DRAG = 41.6;
/** How far a tile follows a cross-slide before friction slows it (the selection hint). */
const SLIDE_HINT = 23;

/** Returns `keys` with `key` added, or removed when it was there. */
export function toggleKey(keys: readonly string[], key: string): readonly string[] {
  return keys.includes(key) ? keys.filter((entry) => entry !== key) : [...keys, key];
}

/** Drops keys of tiles that are no longer on Start. Returns `keys` itself when nothing changed. */
export function pruneKeys(keys: readonly string[], present: ReadonlySet<string>): readonly string[] {
  return keys.every((key) => present.has(key)) ? keys : keys.filter((key) => present.has(key));
}

/**
 * What a touch slide on a tile means so far. `pending` until it moves 2.7 mm; then `pan` when it runs along the
 * scroll axis (the browser scrolls), or a cross-slide at a right angle to it: `none` outside the 90° selection zone,
 * `select` inside it, and `drag` past 11 mm when the tile can move.
 */
export type SlideIntent = "pending" | "pan" | "none" | "select" | "drag";

/**
 * Classifies a slide of (`dx`, `dy`) CSS px. `axis` is the scroll axis of Start: horizontal on the desktop, vertical
 * on the phone. `crossing` is whether the slide already left the pan decision as a cross-slide.
 */
export function classifySlide(
  dx: number,
  dy: number,
  axis: "horizontal" | "vertical",
  { crossing = false, draggable = false }: { crossing?: boolean; draggable?: boolean } = {},
): SlideIntent {
  const along = Math.abs(axis === "horizontal" ? dx : dy);
  const across = Math.abs(axis === "horizontal" ? dy : dx);
  if (!crossing) {
    if (Math.max(along, across) < SLIDE_THRESHOLD) return "pending";
    if (along >= across) return "pan";
  }
  if (draggable && across >= SLIDE_DRAG) return "drag";
  return across >= SLIDE_THRESHOLD && across > along ? "select" : "none";
}

/** How far the tile follows a cross-slide of `across` px: freely up to the hint, then with friction. */
export function slideOffset(across: number): number {
  const distance = Math.abs(across);
  return Math.sign(across) * (distance <= SLIDE_HINT ? distance : SLIDE_HINT + (distance - SLIDE_HINT) * 0.25);
}
