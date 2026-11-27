import { useRef, useState } from "react";
import type { DOMAttributes, PointerEvent as ReactPointerEvent, ReactElement, ReactNode } from "react";
import { flushSync } from "react-dom";
import { IconButton } from "./foundation.js";
import type { MetroStyle } from "./foundation.js";
import { Tooltip } from "./overlays.js";

export interface CrossSlideOptions {
  axis: "horizontal" | "vertical";
  onSelect: () => void;
  threshold?: number;
  disabled?: boolean;
}

export interface CrossSlide {
  preview: boolean;
  touchAction: "pan-x" | "pan-y";
  handlers: Pick<DOMAttributes<HTMLElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onLostPointerCapture" | "onClickCapture">;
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

export function moveItem<Item>(items: readonly Item[], from: number, to: number): Item[] {
  const result = [...items];
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= result.length || to < 0 || to >= result.length || from === to) return result;
  const item = result.splice(from, 1);
  result.splice(to, 0, ...item);
  return result;
}

function collectionItems(root: HTMLElement): Map<string, HTMLElement> {
  const result = new Map<string, HTMLElement>();
  for (const element of root.querySelectorAll<HTMLElement>("[data-metro-motion-item]")) {
    const id = element.getAttribute("data-metro-motion-item");
    if (id !== null) result.set(id, element);
  }
  return result;
}

export function animateCollectionChange(root: HTMLElement | null, update: () => void): void {
  if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }

  const previous = collectionItems(root);
  const bounds = new Map(Array.from(previous, ([id, element]) => [id, element.getBoundingClientRect()]));
  flushSync(update);
  const next = collectionItems(root);
  const duration = 180;
  const timing = { duration, easing: "cubic-bezier(.18,.78,.22,1)" };
  for (const [id, element] of next) {
    const before = bounds.get(id);
    const rect = element.getBoundingClientRect();
    if (!before) {
      element.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      continue;
    }
    const x = before.left - rect.left;
    const y = before.top - rect.top;
    if (x || y) element.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], timing);
  }
  for (const [id, element] of previous) {
    const rect = bounds.get(id);
    if (!rect || next.has(id) || rect.width === 0 || rect.height === 0) continue;
    const clone = element.cloneNode(true);
    if (!(clone instanceof HTMLElement)) continue;
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((child) => child.removeAttribute("id"));
    clone.inert = true;
    clone.setAttribute("aria-hidden", "true");
    Object.assign(clone.style, {
      position: "fixed", top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`,
      height: `${rect.height}px`, pointerEvents: "none", zIndex: "2",
    });
    (root.closest(".metro-provider") ?? document.body).append(clone);
    const animation = clone.animate([{ opacity: 1 }, { opacity: 0 }], timing);
    void animation.finished.then(() => clone.remove(), () => clone.remove());
  }
}

interface Drag {
  id: string;
  from: number;
  to: number;
  pointerId: number;
  y: number;
  x: number;
  dx: number;
  dy: number;
  valid: boolean;
  started: boolean;
  centers: readonly number[];
  step: number;
}

export interface SortableListProps<Item> {
  items: readonly Item[];
  getId: (item: Item) => string;
  renderItem: (item: Item, index: number) => ReactNode;
  dragLabel: (item: Item) => string;
  moveUpLabel: string;
  moveDownLabel: string;
  onReorder: (nextItems: Item[]) => void;
  announceMove: (item: Item, position: number, count: number) => string;
}

export function SortableList<Item>({
  items, getId, renderItem, dragLabel, moveUpLabel, moveDownLabel, onReorder, announceMove,
}: SortableListProps<Item>): ReactElement {
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<Drag | null>(null);
  const [view, setView] = useState<Drag | null>(null);
  const [announcement, setAnnouncement] = useState("");

  function reorder(from: number, to: number): void {
    const item = items[from];
    if (item === undefined || from === to || to < 0 || to >= items.length) return;
    animateCollectionChange(list.current, () => onReorder(moveItem(items, from, to)));
    setAnnouncement(announceMove(item, to + 1, items.length));
  }

  function clear(): void {
    drag.current = null;
    setView(null);
  }

  return (
    <>
      <ul ref={list} className="metro-sortable">
        {items.map((item, index) => {
          const id = getId(item);
          const dragging = view?.id === id && view.started;
          const shift = view?.started && view.valid && index !== view.from
            ? view.from < index && index <= view.to ? -view.step
              : view.to <= index && index < view.from ? view.step : 0
            : 0;
          const style: MetroStyle | undefined = dragging
            ? { "--metro-drag-x": `${view.dx}px`, "--metro-drag-y": `${view.dy}px` }
            : shift ? { "--metro-sort-shift": `${shift}px` } : undefined;
          return (
            <li className="metro-sortable-row" key={id} data-metro-motion-item={id}
              data-drop={view?.started && view.valid && view.to === index && view.from !== index ? (view.to > view.from ? "after" : "before") : undefined}
              data-dragging={dragging || undefined} style={style}>
              {renderItem(item, index)}
              <div className="metro-row-actions">
                <Tooltip label={dragLabel(item)} trigger={(hint) => (
                  <IconButton {...hint} className="metro-drag-handle" icon="grip" label={dragLabel(item)}
                    onKeyDown={(event) => {
                      hint.onKeyDown?.(event);
                      if (event.key === "Escape") clear();
                      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                      event.preventDefault();
                      reorder(index, index + (event.key === "ArrowUp" ? -1 : 1));
                    }}
                    onPointerDown={(event) => {
                      hint.onPointerDown?.(event);
                      const root = list.current;
                      if (event.button !== 0 || !event.isPrimary || !root) return;
                      const rects = Array.from(root.children, (row) => row.getBoundingClientRect());
                      const own = rects[index];
                      if (!own) return;
                      const gap = Number.parseFloat(getComputedStyle(root).rowGap) || 0;
                      const top = root.getBoundingClientRect().top;
                      event.currentTarget.setPointerCapture(event.pointerId);
                      drag.current = { id, from: index, to: index, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
                        dx: 0, dy: 0, valid: false, started: false, step: own.height + gap,
                        centers: rects.map((rect) => (rect.top + rect.bottom) / 2 - top) };
                    }}
                    onPointerMove={(event) => {
                      hint.onPointerMove?.(event);
                      const current = drag.current;
                      const root = list.current;
                      if (current?.pointerId !== event.pointerId || !root) return;
                      const dx = event.clientX - current.x;
                      const dy = event.clientY - current.y;
                      if (!current.started && Math.hypot(dx, dy) < 8) return;
                      const rect = root.getBoundingClientRect();
                      const valid = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
                      let to = current.from;
                      if (valid) {
                        let nearest = Infinity;
                        current.centers.forEach((center, position) => {
                          const distance = Math.abs(event.clientY - rect.top - center);
                          if (distance < nearest) { to = position; nearest = distance; }
                        });
                      }
                      const next = { ...current, dx, dy, to, valid, started: true };
                      drag.current = next;
                      setView(next);
                    }}
                    onPointerUp={(event) => {
                      const current = drag.current;
                      if (current?.pointerId !== event.pointerId) return;
                      clear();
                      if (current.started && current.valid) reorder(current.from, current.to);
                    }}
                    onPointerCancel={clear} onLostPointerCapture={clear} />
                )} />
                <IconButton icon="up" label={moveUpLabel} title={moveUpLabel} aria-disabled={index === 0} onClick={() => reorder(index, index - 1)} />
                <IconButton icon="down" label={moveDownLabel} title={moveDownLabel} aria-disabled={index === items.length - 1} onClick={() => reorder(index, index + 1)} />
              </div>
            </li>
          );
        })}
      </ul>
      <span className="metro-visually-hidden" role="status">{announcement}</span>
    </>
  );
}
