import type { DOMAttributes, PointerEvent as ReactPointerEvent } from "react";
import { useRef, useState } from "react";

export interface CrossSlideOptions {
  axis: "horizontal" | "vertical";
  onSelect: () => void;
  threshold?: number;
  disabled?: boolean;
}

export interface CrossSlide {
  preview: boolean;
  touchAction: "pan-x" | "pan-y";
  handlers: Pick<
    DOMAttributes<HTMLElement>,
    "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onLostPointerCapture" | "onClickCapture"
  >;
}

export function useCrossSlide({ axis, onSelect, threshold = 10.2, disabled = false }: CrossSlideOptions): CrossSlide {
  const [preview, setPreview] = useState(false);
  const start = useRef<{ id: number; x: number; y: number; cross: boolean } | null>(null);
  const consumed = useRef(false);

  function clear(): void {
    start.current = null;
    setPreview(false);
  }

  function move(event: ReactPointerEvent<HTMLElement>): void {
    const gesture = start.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    const main = Math.abs(axis === "horizontal" ? event.clientX - gesture.x : event.clientY - gesture.y);
    const cross = Math.abs(axis === "horizontal" ? event.clientY - gesture.y : event.clientX - gesture.x);
    if (Math.max(main, cross) < threshold) {
      if (gesture.cross) setPreview(false);
      return;
    }
    if (!gesture.cross && main >= cross) {
      clear();
      return;
    }
    if (!gesture.cross) event.currentTarget.setPointerCapture(event.pointerId);
    gesture.cross = true;
    setPreview(cross >= main);
  }

  return {
    preview,
    touchAction: axis === "horizontal" ? "pan-x" : "pan-y",
    handlers: {
      onPointerDown: (event) => {
        consumed.current = false;
        if (disabled || event.pointerType !== "touch" || !event.isPrimary) return;
        if (event.target instanceof Element && event.target.closest("button,input,textarea,[contenteditable]")) return;
        start.current = { id: event.pointerId, x: event.clientX, y: event.clientY, cross: false };
      },
      onPointerMove: move,
      onPointerUp: (event) => {
        const gesture = start.current;
        if (gesture?.id !== event.pointerId) return;
        if (gesture.cross) {
          const dx = Math.abs(event.clientX - gesture.x);
          const dy = Math.abs(event.clientY - gesture.y);
          const along = axis === "horizontal" ? dx : dy;
          const across = axis === "horizontal" ? dy : dx;
          consumed.current = true;
          if (across >= threshold && across > along && !disabled) onSelect();
        }
        clear();
      },
      onPointerCancel: (event) => {
        if (event.pointerId === start.current?.id) clear();
      },
      onLostPointerCapture: (event) => {
        if (event.target === event.currentTarget && event.pointerId === start.current?.id) clear();
      },
      onClickCapture: (event) => {
        if (!consumed.current || event.detail === 0) return;
        consumed.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
