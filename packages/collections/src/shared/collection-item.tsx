import { classes, mergeRefs, usePressAndHold } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import {
  curves,
  durations,
  groupMotion,
  inlineSign,
  startMotion,
  useMotionChange,
  useTilt,
} from "@nmnmcc/metro-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent, ReactElement, ReactNode, Ref } from "react";

import { CROSS_SLIDE_SELECT, useCrossSlide } from "./cross-slide.js";
import type { Entry } from "./types.js";
import { ITEM_KEY, MOUSE_DRAG_THRESHOLD } from "./use-items-view.js";
import type { ItemsView } from "./use-items-view.js";

export interface CollectionItemProps<T> {
  view: ItemsView<T>;
  entry: Entry<T>;
  /** Scroll axis of the collection (cross-slide runs across it). */
  axis: "vertical" | "horizontal";
  platform: "desktop" | "phone";
  className: string;
  selectable: boolean;
  reorderable: boolean;
  /** Total number of items (aria-setsize, needed when items are virtualized). */
  count: number;
  style?: MetroStyle | undefined;
  shift?: string | undefined;
  phoneSelecting?: boolean | undefined;
  /** Selection visuals drawn over the content (border, corner check mark, check box). */
  chrome?: ReactNode;
  /** Content wrapper class (the element that tilts). */
  bodyClassName?: string;
  tilt?: boolean;
  /** Group anchor or other markers. */
  anchor?: string | undefined;
  /** Key of the item's group when its header is a sibling rather than an ancestor, for SemanticZoom. */
  groupAnchor?: string | undefined;
  /** Renders the item as a link to this address (`<a role="option">`). */
  href?: string | undefined;
  ref?: Ref<HTMLElement> | undefined;
  /** Virtualizer index (`data-index`) for measuring the item. */
  measureIndex?: number | undefined;
  /**
   * Edge entry into selection mode (phone multiselect): a tap on the start edge zone selects the item. A press
   * shows the accent hint bar; moving away cancels it.
   */
  edgeEntry?: boolean | undefined;
  children: ReactNode;
}

/**
 * One selectable item: roving tab stop, `option` semantics, tilt on press, desktop touch cross-slide and
 * self-revealing hint (touch), right-click selection (mouse), and the start of a drag (mouse past the drag
 * threshold, cross-slide past the speed bump, or press-and-hold on phone).
 */
export function CollectionItem<T>({
  view,
  entry,
  axis,
  platform,
  className,
  selectable,
  reorderable,
  count,
  style,
  shift,
  phoneSelecting,
  chrome,
  bodyClassName = "metro-collection-item-body",
  tilt = true,
  anchor,
  groupAnchor,
  href,
  ref,
  measureIndex,
  edgeEntry = false,
  children,
}: CollectionItemProps<T>): ReactElement {
  const { key } = entry;
  const selected = view.selected.has(key);
  const dragging = view.drag?.key === key;
  const [hintPointer, setHintPointer] = useState<number | null>(null);
  const [exposed, setExposed] = useState(false);
  const [edgeHover, setEdgeHover] = useState(false);
  const item = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const edgeVisual = useRef<HTMLSpanElement>(null);
  const edge = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const consumed = useRef(false);
  const pending = useRef<(() => void) | null>(null);
  useEffect(() => () => pending.current?.(), []);

  const crossSlideEnabled = platform === "desktop" && (selectable || reorderable);
  const crossSlide = useCrossSlide({
    axis,
    disabled: !crossSlideEnabled,
    onSelect: () => {
      if (selectable) view.toggle(entry);
    },
    onRearrange: reorderable
      ? (event, origin) => {
          consumed.current = true;
          view.beginDrag(entry, event, origin);
        }
      : undefined,
  });
  const hold = usePressAndHold({
    // Phone lifts the item for reordering on press-and-hold; desktop reveals the selection hint.
    delay: platform === "phone" ? 800 : 500,
    disabled: platform === "phone" ? !reorderable : !selectable,
    onHold: (point) => {
      if (platform === "phone") {
        consumed.current = true;
        view.beginDrag(entry, { pointerId: point.pointerId, clientX: point.x, clientY: point.y }, point);
      } else {
        setHintPointer(point.pointerId);
      }
    },
  });
  const tiltRef = useTilt<HTMLDivElement>({ disabled: !tilt || dragging });

  const translate = shift ?? "0px 0px";
  const movement = dragging ? null : translate;
  const slide = axis === "vertical" ? `${crossSlide.offset}px 0px` : `0px ${crossSlide.offset}px`;
  useMotionChange(item, movement, (element, next, before) => {
    if (!next || !before || view.reordering.current) return;
    return startMotion(element, [{ translate: before }, { translate: next }], {
      duration: 220,
      easing: curves.decelerate,
    });
  });
  useMotionChange(body, slide, (element, next, before) => {
    if (crossSlide.state !== "idle") return;
    return startMotion(element, [{ translate: before }, { translate: next }], {
      duration: durations.quick,
      easing: curves.decelerate,
    });
  });
  useMotionChange(body, phoneSelecting, (element, showing) => {
    const check = element.querySelector<HTMLElement>(".metro-selection-check");
    if (!check || showing === undefined) return;
    const hidden = { translate: `calc(${inlineSign(check) * -58} * var(--metro-wp)) 0`, opacity: 0 };
    const visible = { translate: "0 0", opacity: 1 };
    const timing = { duration: 150, easing: curves.accelerate };
    const tracks = [startMotion(check, showing ? [hidden, visible] : [visible, hidden], timing)];
    const list = item.current?.closest<HTMLElement>(".metro-list-view, .metro-grouped-list");
    if (list) {
      const inset = Object.hasOwn(list.dataset, "edgeEntry") ? "calc(24 * var(--metro-wp))" : "var(--metro-item-inset)";
      const withCheck = "calc(86 * var(--metro-wp))";
      tracks.push(
        startMotion(
          element,
          [{ paddingInlineStart: showing ? inset : withCheck }, { paddingInlineStart: showing ? withCheck : inset }],
          timing,
        ),
      );
    }
    return groupMotion(tracks);
  });
  useMotionChange(edgeVisual, exposed ? 1 : edgeHover ? 0.6 : 0, (element, next, before) =>
    startMotion(element, [{ opacity: before }, { opacity: next }], { duration: 300, easing: "ease-out" }),
  );

  const itemRef = useMemo(() => mergeRefs(item, ref), [ref]);
  const click = (event: MouseEvent<HTMLElement>): void => {
    if (event.defaultPrevented) return;
    if (event.target instanceof Element && event.target.closest(".metro-selection-edge")) {
      event.preventDefault();
      return;
    }
    const modifiers = { toggle: event.ctrlKey || event.metaKey, range: event.shiftKey };
    if (href !== undefined) {
      // While items select, a click selects; otherwise a modified click opens the link in a new tab or window.
      const action = view.itemClick(entry);
      if (action === "select") event.preventDefault();
      else if (modifiers.toggle || modifiers.range || event.altKey) return;
      else if (action === "callback") event.preventDefault();
    }
    view.activate(entry, modifiers);
  };
  const bodyRef = useMemo(() => mergeRefs(body, tiltRef), [tiltRef]);
  const releaseHint = (pointerId: number): void => {
    setHintPointer((pointer) => (pointer === pointerId ? null : pointer));
  };

  // A link item is an `<a href>` with the option role, which ARIA allows, so the browser's link features work.
  const Root = href === undefined ? "div" : "a";
  return (
    <Root
      ref={itemRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native <option> cannot hold rich item templates
      role="option"
      href={href}
      draggable={href === undefined ? undefined : false}
      className={classes(className, "metro-collection-item")}
      style={{ ...style, "--metro-collection-shift": translate } as MetroStyle}
      tabIndex={view.tabKey === key ? 0 : -1}
      aria-selected={selectable ? selected : undefined}
      aria-setsize={count}
      aria-posinset={entry.index + 1}
      {...{ [ITEM_KEY]: key }}
      data-metro-anchor={anchor ?? key}
      data-metro-group-anchor={groupAnchor}
      data-metro-focus={key}
      data-metro-motion-item={key}
      data-index={measureIndex}
      data-dragging={dragging || undefined}
      data-pan-axis={crossSlideEnabled ? axis : undefined}
      data-cross-slide={crossSlide.state === "idle" ? undefined : crossSlide.state}
      data-hint={hintPointer !== null && !selected ? "reveal" : undefined}
      data-exposed={exposed || undefined}
      onFocus={(event) => {
        if (event.target === event.currentTarget) view.onItemFocus(key);
      }}
      onPointerDown={(event) => {
        if (!event.isPrimary || (event.target instanceof Element && event.target.closest(".metro-selection-edge")))
          return;
        consumed.current = false;
        crossSlide.handlers.onPointerDown(event);
        hold.onPointerDown(event);
        if (!reorderable || event.pointerType !== "mouse" || event.button !== 0) return;
        // Mouse drag starts once the pointer passes the system drag threshold.
        const origin = { x: event.clientX, y: event.clientY };
        const pointerId = event.pointerId;
        const move = (next: PointerEvent): void => {
          if (next.pointerId !== pointerId) return;
          if (Math.hypot(next.clientX - origin.x, next.clientY - origin.y) < MOUSE_DRAG_THRESHOLD) return;
          stop();
          consumed.current = true;
          view.beginDrag(entry, next, origin);
        };
        const stop = (): void => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", end);
          window.removeEventListener("pointercancel", end);
          pending.current = null;
        };
        const end = (next: PointerEvent): void => {
          if (next.pointerId === pointerId) stop();
        };
        pending.current?.();
        pending.current = stop;
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
      }}
      onPointerMove={(event) => {
        crossSlide.handlers.onPointerMove(event);
        hold.onPointerMove(event);
      }}
      onPointerUp={(event) => {
        crossSlide.handlers.onPointerUp(event);
        hold.onPointerUp(event);
        releaseHint(event.pointerId);
      }}
      onPointerCancel={(event) => {
        crossSlide.handlers.onPointerCancel(event);
        hold.onPointerCancel(event);
        releaseHint(event.pointerId);
      }}
      onPointerLeave={(event) => {
        hold.onPointerLeave(event);
        releaseHint(event.pointerId);
      }}
      onLostPointerCapture={crossSlide.handlers.onLostPointerCapture}
      onClickCapture={(event) => {
        if (event.detail === 0) return;
        hold.onClickCapture(event);
        const slid = crossSlide.consumeClick();
        if (slid || consumed.current) {
          consumed.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onClick={click}
      onContextMenu={(event) => {
        // Desktop: right-click selects or deselects an item (the app bar then shows selection commands). A link
        // keeps the browser's link menu.
        if (platform === "phone" || !selectable || href !== undefined || event.defaultPrevented) return;
        event.preventDefault();
        view.toggle(entry);
      }}
    >
      <div ref={bodyRef} className={bodyClassName} style={{ "--metro-collection-slide": slide } as MetroStyle}>
        {children}
        {chrome}
      </div>
      {edgeEntry && (
        <span
          className="metro-selection-edge"
          aria-hidden="true"
          onPointerEnter={(event) => setEdgeHover(event.pointerType === "mouse")}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button > 0) return;
            consumed.current = true;
            edge.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
            setExposed(true);
          }}
          onPointerMove={(event) => {
            const start = edge.current;
            if (!start || start.pointerId !== event.pointerId) return;
            if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CROSS_SLIDE_SELECT) {
              edge.current = null;
              setExposed(false);
            }
          }}
          onPointerUp={(event) => {
            if (edge.current?.pointerId !== event.pointerId) return;
            edge.current = null;
            setExposed(false);
            view.toggle(entry);
          }}
          onPointerCancel={(event) => {
            if (edge.current?.pointerId !== event.pointerId) return;
            edge.current = null;
            setExposed(false);
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") setEdgeHover(false);
            if (edge.current?.pointerId !== event.pointerId) return;
            edge.current = null;
            setExposed(false);
          }}
        >
          <span ref={edgeVisual} className="metro-selection-edge-visual" data-hover={edgeHover || undefined} />
        </span>
      )}
    </Root>
  );
}
