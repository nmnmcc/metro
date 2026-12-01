/** A box on screen, in CSS px. */
export interface SpatialBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A screen direction: `[x, y]` with one axis at 0, such as `[1, 0]` for right. */
export type SpatialStep = readonly [x: -1 | 0 | 1, y: -1 | 0 | 1];

/** The arrow keys as screen directions. They move on screen, so they stay the same in right-to-left layouts. */
export const arrowSteps: Readonly<Record<string, SpatialStep>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** How much a box off the line of travel costs against one that lies on it. */
const crossWeight = 3;

/**
 * Picks the box to move to from `from` in direction `step`: the nearest centre ahead, where distance across the
 * direction counts three times as much as distance along it. Returns -1 when nothing lies ahead.
 */
export function nearestInDirection(from: SpatialBox, boxes: readonly SpatialBox[], step: SpatialStep): number {
  const [dx, dy] = step;
  const ox = from.left + from.width / 2;
  const oy = from.top + from.height / 2;
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  boxes.forEach((box, index) => {
    if (box.width === 0 || box.height === 0) return;
    const x = box.left + box.width / 2 - ox;
    const y = box.top + box.height / 2 - oy;
    const along = x * dx + y * dy;
    if (along <= 1) return;
    const score = along + Math.abs(dx === 0 ? x : y) * crossWeight;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}
