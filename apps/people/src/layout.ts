import { useMediaQuery, useMetroPlatform } from "@nmnmcc/metro";
import type { KeyboardEvent } from "react";

/** Snapped and phone views (below 500 px, or a phone) list contacts in one column that scrolls down. */
export function useNarrow(): boolean {
  const platform = useMetroPlatform();
  const narrow = useMediaQuery("(width < 500px)");
  return narrow || platform === "phone";
}

const steps: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * Moves focus between `[data-people-cell]` items with the arrow keys, by position on screen, in the search results
 * grid. Hubs move focus with their own arrow navigation.
 */
export function moveBetweenCells(event: KeyboardEvent<HTMLElement>): void {
  const step = steps[event.key];
  if (!step || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const from = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-people-cell]") : null;
  if (!from || !event.currentTarget.contains(from)) return;
  const [dx, dy] = step;
  const origin = from.getBoundingClientRect();
  const ox = origin.left + origin.width / 2;
  const oy = origin.top + origin.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const cell of event.currentTarget.querySelectorAll<HTMLElement>("[data-people-cell]")) {
    if (cell === from || cell.closest("[hidden],[inert]")) continue;
    const box = cell.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    const centerY = box.top + box.height / 2;
    if (dx !== 0 && (centerY < origin.top || centerY > origin.bottom)) continue;
    const x = box.left + box.width / 2 - ox;
    const y = centerY - oy;
    const along = x * dx + y * dy;
    if (along <= 1) continue;
    const across = Math.abs(dx === 0 ? x : y);
    const score = along + across * 3;
    if (score < bestScore) {
      bestScore = score;
      best = cell;
    }
  }
  if (!best) return;
  event.preventDefault();
  best.focus({ preventScroll: true });
  best.scrollIntoView({ block: "nearest", inline: "nearest" });
}
