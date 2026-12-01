import { useEvent } from "@nmnmcc/metro-core";
import { clearMotion, curves, startMotion } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import type { StartDropTarget } from "./layout.js";
import { SLIDE_THRESHOLD } from "./selection.js";

export interface TileDrag {
  readonly id: string;
  readonly target: StartDropTarget | undefined;
}

/** The press that may start a drag: a pointer event on a tile's cell. */
export interface DragPress {
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget: EventTarget | null;
}

const targetSelector = "[data-start-cell], [data-start-new-group]";
const faceSelector = ".metro-start-face";
const dragTiming = { duration: 333, easing: curves.decelerate };

const swallow = (click: MouseEvent): void => {
  click.preventDefault();
  click.stopPropagation();
};

const sameTarget = (a: StartDropTarget | undefined, b: StartDropTarget | undefined): boolean =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    ("tile" in a ? "tile" in b && a.tile === b.tile : "newGroup" in b && a.newGroup === b.newGroup));

/**
 * Drags a tile with a pointer. The tile lifts once the pointer moves 2.7 mm (or at once from `origin`, when a
 * cross-slide already passed that distance), follows the pointer, and previews the tile or new-group gap below it.
 * Escape, a lost window, or a cancelled pointer send it back. The click that ends a drag does not launch the tile.
 */
export function useTileDrag(
  root: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  onEnd: (id: string, target: StartDropTarget | undefined) => void,
): {
  drag: TileDrag | undefined;
  startDrag: (press: DragPress, id: string, origin?: { x: number; y: number }) => void;
} {
  const [drag, setDrag] = useState<TileDrag>();
  const stopDrag = useRef<(() => void) | undefined>(undefined);
  const end = useEvent(onEnd);

  if (!enabled && drag) setDrag(undefined);
  useLayoutEffect(() => (enabled ? () => stopDrag.current?.() : undefined), [enabled]);

  const startDrag = (press: DragPress, id: string, origin?: { x: number; y: number }): void => {
    const surface = root.current;
    const cell = press.currentTarget;
    if (!enabled || stopDrag.current || !surface || !(cell instanceof HTMLElement)) return;
    const face = cell.querySelector<HTMLElement>(faceSelector);
    const document = cell.ownerDocument;
    const view = document.defaultView;
    if (!face || !view) return;

    const { pointerId } = press;
    const originX = origin?.x ?? press.clientX;
    const originY = origin?.y ?? press.clientY;
    let moved = false;
    let x = 0;
    let y = 0;
    let target: StartDropTarget | undefined;
    let dragStarted = false;
    const home = face.getBoundingClientRect();
    const keyboardCancel = (key: KeyboardEvent): void => {
      if (key.key !== "Escape" || !moved) return;
      key.preventDefault();
      key.stopPropagation();
      finish(false);
    };
    const findTarget = (clientX: number, clientY: number): StartDropTarget | undefined => {
      const hit = document
        .elementsFromPoint(clientX, clientY)
        .filter((element) => !face.contains(element))
        .map((element) => element.closest<HTMLElement>(targetSelector))
        .find((candidate) => candidate?.closest(".metro-start") === surface);
      const tile = hit?.dataset["startCell"];
      if (tile !== undefined) return tile === id ? undefined : { tile };
      const gap = hit?.dataset["startNewGroup"];
      return gap === undefined ? undefined : { newGroup: Number(gap) };
    };
    const update = (clientX: number, clientY: number): void => {
      const current = cell.getBoundingClientRect();
      x = clientX - originX + home.left - current.left;
      y = clientY - originY + home.top - current.top;
      face.style.translate = `${x}px ${y}px`;
      const next = findTarget(clientX, clientY);
      if (!sameTarget(next, target) || !dragStarted) {
        dragStarted = true;
        target = next;
        setDrag({ id, target });
      }
    };
    const lift = (): void => {
      moved = true;
      clearMotion(face);
    };
    const move = (next: PointerEvent): void => {
      if (next.pointerId !== pointerId) return;
      if (!moved) {
        if (Math.hypot(next.clientX - originX, next.clientY - originY) < SLIDE_THRESHOLD) return;
        lift();
      }
      update(next.clientX, next.clientY);
    };
    const cleanup = (): void => {
      view.removeEventListener("pointermove", move);
      view.removeEventListener("pointerup", up);
      view.removeEventListener("pointercancel", cancel);
      view.removeEventListener("keydown", keyboardCancel, true);
      view.removeEventListener("blur", blur);
      face.style.removeProperty("translate");
      stopDrag.current = undefined;
    };
    const swallowClick = (): void => {
      view.addEventListener("click", swallow, { capture: true, once: true });
      // The click that ends a drag fires in the same task as pointerup; later clicks are the user's own.
      view.setTimeout(() => view.removeEventListener("click", swallow, { capture: true }), 0);
    };
    const finish = (commit: boolean): void => {
      cleanup();
      if (!moved) return;
      setDrag(undefined);
      end(id, commit ? target : undefined);
      const dropped = surface.querySelector<HTMLElement>(`[data-start-cell="${CSS.escape(id)}"] > ${faceSelector}`);
      if (dropped) {
        startMotion(dropped, [{ translate: `${x}px ${y}px` }, { translate: "0 0" }], dragTiming);
      }
    };
    const up = (next: PointerEvent): void => {
      if (next.pointerId !== pointerId) return;
      if (moved) {
        update(next.clientX, next.clientY);
        swallowClick();
      }
      finish(true);
    };
    const cancel = (next: PointerEvent): void => {
      if (next.pointerId === pointerId) finish(false);
    };
    const blur = (): void => finish(false);

    stopDrag.current = cleanup;
    view.addEventListener("pointermove", move);
    view.addEventListener("pointerup", up);
    view.addEventListener("pointercancel", cancel);
    view.addEventListener("keydown", keyboardCancel, true);
    view.addEventListener("blur", blur);
    if (origin) {
      lift();
      update(press.clientX, press.clientY);
    }
  };
  return { drag, startDrag };
}
