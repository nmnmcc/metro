import { distanceToEdge } from "../internal/edge.js";
import type { Point, Viewport } from "../internal/edge.js";

/** Charms bar width (CSS px). */
export const CHARMS_WIDTH = 86;
/** Size of the corner area that opens the charms when the pointer reaches it. */
export const HOT_CORNER = 8;
/** Distance the pointer moves along the edge from the corner before the full bar appears. */
export const REVEAL_TRAVEL = 40;

/**
 * Where the charms are as the mouse moves:
 * - `hidden`.
 * - `hint`: the pointer is in a hot corner; the charm icons appear over the page without the bar.
 * - `open`: the pointer moved along the end edge from the corner; the bar, labels and clock appear. A bar
 * opened this way closes when the pointer leaves it (`pointer: true`); one opened by keyboard, swipe or
 * code stays until dismissed.
 */
export type CharmsPointerState =
  | { readonly mode: "hidden" }
  | { readonly mode: "hint"; readonly corner: "top" | "bottom" }
  | { readonly mode: "open"; readonly pointer: boolean };

/** The next charms state for a mouse position. */
export function nextCharmsState(
  state: CharmsPointerState,
  point: Point,
  viewport: Viewport,
  dir: "ltr" | "rtl",
  barWidth: number = CHARMS_WIDTH,
): CharmsPointerState {
  const fromEnd = distanceToEdge(point, "end", viewport, dir);
  const fromTop = distanceToEdge(point, "top", viewport, dir);
  const fromBottom = distanceToEdge(point, "bottom", viewport, dir);
  const inside = fromEnd >= 0 && fromEnd <= viewport.width && fromTop >= 0 && fromBottom >= 0;
  const alongside = inside && fromEnd <= barWidth;
  const inCorner = inside && fromEnd <= HOT_CORNER && (fromTop <= HOT_CORNER || fromBottom <= HOT_CORNER);
  switch (state.mode) {
    case "hidden":
      return inCorner ? { mode: "hint", corner: fromTop <= HOT_CORNER ? "top" : "bottom" } : state;
    case "hint": {
      if (!alongside) return { mode: "hidden" };
      const travel = state.corner === "top" ? fromTop : fromBottom;
      return travel >= REVEAL_TRAVEL ? { mode: "open", pointer: true } : state;
    }
    case "open":
      return state.pointer && !alongside ? { mode: "hidden" } : state;
  }
}
