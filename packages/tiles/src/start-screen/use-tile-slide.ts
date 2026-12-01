import { useEvent } from "@nmnmcc/metro-core";
import { curves, durations, startMotion } from "@nmnmcc/metro-motion";
import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { classifySlide, slideOffset } from "./selection.js";
import type { DragPress } from "./use-tile-drag.js";

interface Slide {
  readonly id: string;
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly cell: HTMLElement;
  crossing: boolean;
}

const face = (cell: HTMLElement): HTMLElement | null => cell.querySelector<HTMLElement>(".metro-start-face");

export interface TileSlideOptions {
  /** Scroll axis of Start; the cross-slide runs at a right angle to it. */
  readonly axis: "horizontal" | "vertical";
  readonly selectable: boolean;
  readonly draggable: boolean;
  readonly onSelect: (id: string) => void;
  readonly onDrag: (press: DragPress, id: string, origin: { x: number; y: number }) => void;
}

export interface TileSlide {
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>, id: string) => void;
  readonly onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  /** True once, right after a cross-slide, so its trailing click does not launch the tile. */
  readonly consumeClick: () => boolean;
}

/**
 * Touch cross-slide on Start tiles. Sliding a tile across the scroll axis (down on the desktop, sideways on the
 * phone) shows the selection check; lifting the finger in the zone toggles the tile. Sliding past 11 mm picks the
 * tile up to drag it, when tiles can move. A slide along the scroll axis is left to the browser to pan.
 */
export function useTileSlide(options: TileSlideOptions): TileSlide {
  const slide = useRef<Slide | undefined>(undefined);
  const consumed = useRef(false);
  const select = useEvent(options.onSelect);
  const startDrag = useEvent(options.onDrag);
  const { axis, selectable, draggable } = options;

  const reset = (animate: boolean): void => {
    const current = slide.current;
    slide.current = undefined;
    if (!current) return;
    delete current.cell.dataset["crossSlide"];
    const element = face(current.cell);
    if (!element) return;
    const from = element.style.translate;
    element.style.removeProperty("translate");
    if (animate && from) {
      startMotion(element, [{ translate: from }, { translate: "0 0" }], {
        duration: durations.standard,
        easing: curves.decelerate,
      });
    }
  };

  return {
    consumeClick: () => {
      const value = consumed.current;
      consumed.current = false;
      return value;
    },
    onPointerDown: (event, id) => {
      consumed.current = false;
      if ((!selectable && !draggable) || event.pointerType !== "touch" || !event.isPrimary) return;
      reset(false);
      const { pointerId, clientX: x, clientY: y, currentTarget: cell } = event;
      slide.current = { id, pointerId, x, y, cell, crossing: false };
    },
    onPointerMove: (event) => {
      const current = slide.current;
      if (!current || current.pointerId !== event.pointerId) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      const intent = classifySlide(dx, dy, axis, { crossing: current.crossing, draggable });
      if (intent === "pending") return;
      if (intent === "pan") {
        reset(false);
        return;
      }
      if (!current.crossing) {
        current.crossing = true;
        try {
          current.cell.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic pointers cannot be captured; the slide still works without capture.
        }
      }
      if (intent === "drag") {
        const { id, x, y } = current;
        reset(false);
        consumed.current = true;
        startDrag(event, id, { x, y });
        return;
      }
      const across = axis === "horizontal" ? dy : dx;
      if (selectable) current.cell.dataset["crossSlide"] = intent === "select" ? "selecting" : "idle";
      const element = face(current.cell);
      const offset = slideOffset(across);
      if (element) element.style.translate = axis === "horizontal" ? `0 ${offset}px` : `${offset}px 0`;
    },
    onPointerUp: (event) => {
      const current = slide.current;
      if (!current || current.pointerId !== event.pointerId) return;
      if (current.crossing) {
        consumed.current = true;
        const dx = event.clientX - current.x;
        const dy = event.clientY - current.y;
        if (selectable && classifySlide(dx, dy, axis, { crossing: true }) === "select") select(current.id);
      }
      reset(true);
    },
    onPointerCancel: (event) => {
      if (slide.current?.pointerId === event.pointerId) reset(true);
    },
  };
}
