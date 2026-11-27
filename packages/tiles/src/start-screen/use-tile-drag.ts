import { useEvent } from "@nmnmcc/metro-core";
import { clearMotion, curves, startMotion } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";

interface TileDrag {
  id: string;
  target: string | undefined;
}

const tileSelector = "[data-start-cell]";
const faceSelector = ".metro-start-face";
const dragTiming = { duration: 333, easing: curves.decelerate };

export function useTileDrag(
  root: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  onEnd: (id: string, target: string | undefined) => void,
): { drag: TileDrag | undefined; startDrag: (event: ReactPointerEvent<HTMLElement>, id: string) => void } {
  const [drag, setDrag] = useState<TileDrag>();
  const stopDrag = useRef<(() => void) | undefined>(undefined);
  const end = useEvent(onEnd);

  if (!enabled && drag) setDrag(undefined);
  useLayoutEffect(() => (enabled ? () => stopDrag.current?.() : undefined), [enabled]);

  const startDrag = (event: ReactPointerEvent<HTMLElement>, id: string): void => {
    if (!enabled || stopDrag.current || !event.isPrimary || event.button !== 0) return;
    const surface = root.current;
    const cell = event.currentTarget;
    const face = cell.querySelector<HTMLElement>(faceSelector);
    const document = cell.ownerDocument;
    const view = document.defaultView;
    if (!surface || !face || !view) return;

    const { pointerId, clientX: originX, clientY: originY } = event;
    let moved = false;
    let x = 0;
    let y = 0;
    let target: string | undefined;
    let dragStarted = false;
    const home = face.getBoundingClientRect();
    const keyboardCancel = (key: KeyboardEvent): void => {
      if (key.key !== "Escape" || !moved) return;
      key.preventDefault();
      key.stopPropagation();
      finish(false);
    };
    const findTarget = (clientX: number, clientY: number): string | undefined =>
      document
        .elementsFromPoint(clientX, clientY)
        .filter((element) => !face.contains(element))
        .map((element) => element.closest<HTMLElement>(tileSelector))
        .find((candidate) => candidate?.closest(".metro-start") === surface)?.dataset["startCell"];
    const update = (clientX: number, clientY: number): void => {
      const current = cell.getBoundingClientRect();
      x = clientX - originX + home.left - current.left;
      y = clientY - originY + home.top - current.top;
      face.style.translate = `${x}px ${y}px`;
      const next = findTarget(clientX, clientY);
      if (next !== target || !dragStarted) {
        dragStarted = true;
        target = next;
        setDrag({ id, target: target === id ? undefined : target });
      }
    };
    const move = (next: PointerEvent): void => {
      if (next.pointerId !== pointerId) return;
      if (!moved) {
        if (Math.hypot(next.clientX - originX, next.clientY - originY) < 10.2) return;
        moved = true;
        clearMotion(face);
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
    const finish = (commit: boolean): void => {
      cleanup();
      if (!moved) return;
      setDrag(undefined);
      end(id, commit && target !== id ? target : undefined);
      const dropped = surface.querySelector<HTMLElement>(`[data-start-cell="${CSS.escape(id)}"] > ${faceSelector}`);
      if (dropped) {
        startMotion(dropped, [{ translate: `${x}px ${y}px` }, { translate: "0 0" }], dragTiming);
      }
    };
    const up = (next: PointerEvent): void => {
      if (next.pointerId !== pointerId) return;
      if (moved) update(next.clientX, next.clientY);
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
  };
  return { drag, startDrag };
}
