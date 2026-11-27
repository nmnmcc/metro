import type { ReactElement, ReactNode } from "react";
import { useRef, useState } from "react";
import type { MetroStyle } from "../../types.js";
import { animateCollectionChange } from "../../utils/animate-collection-change.js";
import { moveItem } from "../../utils/move-item.js";
import { IconButton } from "../icon-button/icon-button.js";
import { Tooltip } from "../tooltip/tooltip.js";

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
  items,
  getId,
  renderItem,
  dragLabel,
  moveUpLabel,
  moveDownLabel,
  onReorder,
  announceMove,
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
          const shift =
            view?.started && view.valid && index !== view.from
              ? view.from < index && index <= view.to
                ? -view.step
                : view.to <= index && index < view.from
                  ? view.step
                  : 0
              : 0;
          const style: MetroStyle | undefined = dragging
            ? { "--metro-drag-x": `${view.dx}px`, "--metro-drag-y": `${view.dy}px` }
            : shift
              ? { "--metro-sort-shift": `${shift}px` }
              : undefined;
          return (
            <li
              className="metro-sortable-row"
              key={id}
              data-metro-motion-item={id}
              data-drop={
                view?.started && view.valid && view.to === index && view.from !== index
                  ? view.to > view.from
                    ? "after"
                    : "before"
                  : undefined
              }
              data-dragging={dragging || undefined}
              style={style}
            >
              {renderItem(item, index)}
              <div className="metro-row-actions">
                <Tooltip
                  label={dragLabel(item)}
                  trigger={(hint) => (
                    <IconButton
                      {...hint}
                      className="metro-drag-handle"
                      icon="grip"
                      label={dragLabel(item)}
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
                        drag.current = {
                          id,
                          from: index,
                          to: index,
                          pointerId: event.pointerId,
                          x: event.clientX,
                          y: event.clientY,
                          dx: 0,
                          dy: 0,
                          valid: false,
                          started: false,
                          step: own.height + gap,
                          centers: rects.map((rect) => (rect.top + rect.bottom) / 2 - top),
                        };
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
                        const valid =
                          event.clientX >= rect.left &&
                          event.clientX <= rect.right &&
                          event.clientY >= rect.top &&
                          event.clientY <= rect.bottom;
                        let to = current.from;
                        if (valid) {
                          let nearest = Infinity;
                          current.centers.forEach((center, position) => {
                            const distance = Math.abs(event.clientY - rect.top - center);
                            if (distance < nearest) {
                              to = position;
                              nearest = distance;
                            }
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
                      onPointerCancel={clear}
                      onLostPointerCapture={clear}
                    />
                  )}
                />
                <IconButton
                  icon="up"
                  label={moveUpLabel}
                  title={moveUpLabel}
                  aria-disabled={index === 0}
                  onClick={() => reorder(index, index - 1)}
                />
                <IconButton
                  icon="down"
                  label={moveDownLabel}
                  title={moveDownLabel}
                  aria-disabled={index === items.length - 1}
                  onClick={() => reorder(index, index + 1)}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <span className="metro-visually-hidden" role="status">
        {announcement}
      </span>
    </>
  );
}
