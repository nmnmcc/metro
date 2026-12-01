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
  const [hint, setHint] = useState(false);
  const [exposed, setExposed] = useState(false);
  const [edgeHover, setEdgeHover] = useState(false);
  const item = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const edgeVisual = useRef<HTMLSpanElement>(null);
  const edge = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const consumed = useRef(false);
  const pending = useRef<(() => void) | null>(null);
  useEffect(() => () => pending.current?.(), []);

  const crossSlide = useCrossSlide({
    axis,
    disabled: platform === "phone" || (!selectable && !reorderable),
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
  const press = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const hold = usePressAndHold({
    // Phone lifts the item for reordering on press-and-hold; desktop reveals the selection hint.
    delay: platform === "phone" ? 800 : 500,
    disabled: platform === "phone" ? !reorderable : !selectable,
    onHold: (point) => {
      const start = press.current;
      if (platform === "phone") {
        if (!start) return;
        consumed.current = true;
        view.beginDrag(entry, { pointerId: start.pointerId, clientX: point.x, clientY: point.y }, point);
      } else {
        setHint(true);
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
    const modifiers = { toggle: event.ctrlKey || event.metaKey, range: event.shiftKey };
    if (href !== undefined) {
      // While items select, a click selects; otherwise a modified click opens the link in a new tab or window.
      if (view.itemClick === "select") event.preventDefault();
      else if (modifiers.toggle || modifiers.range || event.altKey) return;
      else if (view.itemClick === "callback") event.preventDefault();
    }
    view.activate(entry, modifiers);
  };
  const bodyRef = useMemo(() => mergeRefs(body, tiltRef), [tiltRef]);
  const releaseHint = (): void => setHint(false);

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
      data-cross-slide={crossSlide.state === "idle" ? undefined : crossSlide.state}
      data-hint={hint && !selected ? "reveal" : undefined}
      data-exposed={exposed || undefined}
      onFocus={(event) => {
        if (event.target === event.currentTarget) view.onItemFocus(key);
      }}
      onPointerDown={(event) => {
        crossSlide.handlers.onPointerDown(event);
        hold.onPointerDown(event);
        consumed.current = false;
        press.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        if (!reorderable || event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary) return;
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
          window.removeEventListener("pointerup", stop);
          window.removeEventListener("pointercancel", stop);
          pending.current = null;
        };
        pending.current?.();
        pending.current = stop;
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", stop);
        window.addEventListener("pointercancel", stop);
      }}
      onPointerMove={(event) => {
        crossSlide.handlers.onPointerMove(event);
        hold.onPointerMove(event);
      }}
      onPointerUp={(event) => {
        crossSlide.handlers.onPointerUp(event);
        hold.onPointerUp();
        releaseHint();
      }}
      onPointerCancel={(event) => {
        crossSlide.handlers.onPointerCancel(event);
        hold.onPointerCancel();
        releaseHint();
      }}
      onPointerLeave={hold.onPointerLeave}
      onLostPointerCapture={crossSlide.handlers.onLostPointerCapture}
      onClickCapture={(event) => {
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
            const start = edge.current;
            edge.current = null;
            setExposed(false);
            if (!start || start.pointerId !== event.pointerId) return;
            consumed.current = true;
            view.toggle(entry);
          }}
          onPointerCancel={() => {
            edge.current = null;
            setExposed(false);
          }}
          onPointerLeave={() => {
            setEdgeHover(false);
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
