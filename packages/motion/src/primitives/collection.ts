import { flushSync } from "react-dom";

import { groupMotion, motionPreference, startMotion } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

const move = { duration: durations.listMove, easing: curves.decelerate };
const leavingByRoot = new WeakMap<HTMLElement, Map<string, { clone: HTMLElement; motion: MotionPlayback }>>();
const entering = new WeakMap<HTMLElement, MotionPlayback>();
const moving = new WeakMap<HTMLElement, MotionPlayback>();

function items(root: HTMLElement): Map<string, HTMLElement> {
  const result = new Map<string, HTMLElement>();
  for (const element of root.querySelectorAll<HTMLElement>("[data-metro-motion-item]")) {
    const id = element.dataset["metroMotionItem"];
    if (id !== undefined) result.set(id, element);
  }
  return result;
}

/**
 * Start all collection animations in one batch. Mark each item with `data-metro-motion-item="<stable id>"` and
 * apply the change in `update`. New items grow in from 85% over 400 ms while they fade in over 167 ms. Removed items
 * fade and shrink in place over 120 ms. Moved items slide to their new places over 400 ms.
 */
export function animateCollectionChange(root: HTMLElement | null, update: () => void): void {
  const view = root?.ownerDocument.defaultView;
  if (!root || !view || motionPreference(view)?.matches) {
    if (root) cancelCollectionMotion(root);
    update();
    return;
  }
  const previous = items(root);
  const snapshots = new Map(
    Array.from(previous, ([id, element]) => {
      const { opacity, direction } = view.getComputedStyle(element);
      return [id, { rect: element.getBoundingClientRect(), opacity, direction }];
    }),
  );
  for (const element of previous.values()) {
    moving.get(element)?.cancel();
    moving.delete(element);
  }
  flushSync(update);
  const next = items(root);
  const leaving = leavingByRoot.get(root) ?? new Map<string, { clone: HTMLElement; motion: MotionPlayback }>();
  leavingByRoot.set(root, leaving);
  for (const [id, element] of next) {
    const removed = leaving.get(id);
    if (removed) {
      leaving.delete(id);
      removed.motion.cancel();
      removed.clone.remove();
    }
    const before = snapshots.get(id)?.rect;
    if (!before) {
      const { opacity } = view.getComputedStyle(element);
      entering.set(
        element,
        groupMotion([
          startMotion(element, [{ scale: 0.85 }, { scale: 1 }], { ...move, composite: "add" }),
          startMotion(element, [{ opacity: 0 }, { opacity }], { duration: durations.quick, easing: curves.linear }),
        ]),
      );
      continue;
    }
    const rect = element.getBoundingClientRect();
    const x = before.left - rect.left;
    const y = before.top - rect.top;
    if (x || y) {
      moving.set(
        element,
        startMotion(element, [{ translate: `${x}px ${y}px` }, { translate: "0 0" }], { ...move, composite: "add" }),
      );
    }
  }
  for (const [id, element] of previous) {
    if (next.get(id) === element) continue;
    entering.get(element)?.cancel();
    entering.delete(element);
    const snapshot = snapshots.get(id);
    if (!snapshot || next.has(id)) continue;
    const { rect, opacity, direction } = snapshot;
    if (rect.width === 0 || rect.height === 0) continue;
    const clone = element.cloneNode(true);
    if (!(clone instanceof view.HTMLElement)) continue;
    clone.removeAttribute("id");
    for (const child of clone.querySelectorAll("[id]")) child.removeAttribute("id");
    clone.inert = true;
    clone.setAttribute("aria-hidden", "true");
    Object.assign(clone.style, {
      position: "fixed",
      inset: `${rect.top}px auto auto ${rect.left}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      boxSizing: "border-box",
      direction,
      margin: "0",
      translate: "none",
      pointerEvents: "none",
      zIndex: "2",
    });
    (root.closest(".metro-provider") ?? root.ownerDocument.body).append(clone);
    const motion = startMotion(
      clone,
      [
        { opacity, scale: 1 },
        { opacity: 0, scale: 0.85 },
      ],
      { duration: durations.listRemove, easing: curves.linear, fill: "forwards" },
    );
    leaving.set(id, { clone, motion });
    void (async () => {
      await motion.finished;
      if (leaving.get(id)?.motion === motion) leaving.delete(id);
      clone.remove();
      motion.cancel();
    })();
  }
}

/** Releases collection movement and any exit snapshots when the owning view unmounts. */
export function cancelCollectionMotion(root: HTMLElement): void {
  for (const element of items(root).values()) {
    entering.get(element)?.cancel();
    entering.delete(element);
    moving.get(element)?.cancel();
    moving.delete(element);
  }
  const leaving = leavingByRoot.get(root);
  if (!leaving) return;
  leavingByRoot.delete(root);
  for (const { clone, motion } of leaving.values()) {
    motion.cancel();
    clone.remove();
  }
  leaving.clear();
}

/** Moves an item within a list. Out-of-range or no-op moves return an unchanged copy. */
export function moveItem<Item>(list: readonly Item[], from: number, to: number): Item[] {
  const result = [...list];
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    from >= result.length ||
    to < 0 ||
    to >= result.length ||
    from === to
  )
    return result;
  const item = result.splice(from, 1);
  result.splice(to, 0, ...item);
  return result;
}
