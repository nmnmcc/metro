import { useControllableState, useEvent } from "@nmnmcc/metro-core";
import {
  animateCollectionChange,
  cancelCollectionMotion,
  clearMotion,
  run,
  scheduleMotionFrame,
} from "@nmnmcc/metro-motion";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import { flushSync } from "react-dom";

import { keyToMove, moveFocus, typeahead } from "./navigation.js";
import type { Cell } from "./navigation.js";
import { useAnnouncer } from "./parts.js";
import { applySelection, pruneSelection, selectAll } from "./selection.js";
import type { SelectionGesture, SelectionMode } from "./selection.js";
import type { CollectionMessages, Entry } from "./types.js";

/** Attribute that names an item element by key inside a collection root. */
export const ITEM_KEY = "data-metro-collection-key";

/** Desktop drag threshold for the mouse: 4 px in either direction. */
export const MOUSE_DRAG_THRESHOLD = 4;

export interface DragState {
  readonly key: string;
  readonly from: number;
  /** Drop target index, or `null` when the pointer is outside the collection (the drop would cancel). */
  readonly to: number | null;
  /** Offset of the dragged item from its slot, in CSS px. */
  readonly x: number;
  readonly y: number;
}

/** The pointer that starts a drag. */
export interface PointerStart {
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
}

export interface ItemsViewOptions<T> {
  root: RefObject<HTMLElement | null>;
  /** The element that scrolls (auto-scroll while dragging). */
  scroller: RefObject<HTMLElement | null>;
  entries: readonly Entry<T>[];
  cells: readonly Cell[];
  axis: "vertical" | "horizontal";
  rtl: boolean;
  selectionMode: SelectionMode;
  selectedKeys?: readonly string[] | undefined;
  defaultSelectedKeys?: readonly string[] | undefined;
  onSelectionChange?: ((keys: readonly string[]) => void) | undefined;
  itemClickEnabled: boolean;
  toggleOnClick?: boolean | undefined;
  onItemClick?: ((item: T, key: string) => void) | undefined;
  getItemHref?: ((item: T, key: string) => string | undefined) | undefined;
  reorderable: boolean;
  onReorder?: ((from: number, to: number) => void) | undefined;
  messages: CollectionMessages;
  /** Number of lines in one viewport (PageUp / PageDown). */
  pageLines: () => number;
  /** Brings an item into view (virtualized collections scroll by index). */
  scrollToIndex: (index: number) => void;
  /** Index the dragged item would take at a pointer position, or `null` outside the collection. */
  dropIndexAt?: ((x: number, y: number, from: number) => number | null) | undefined;
}

export interface ItemsView<T> {
  readonly selected: ReadonlySet<string>;
  readonly selectedKeys: readonly string[];
  readonly focusKey: string | null;
  /** Key of the item that is in the tab order (focused, else first selected, else first). */
  readonly tabKey: string | null;
  readonly focusIndex: number;
  readonly drag: DragState | null;
  /** The collection animation owns item positions during a reorder commit. */
  readonly reordering: RefObject<boolean>;
  readonly announcement: string;
  readonly multiselectable: boolean;
  /** What a plain click or Enter on an item does: select it, follow its link, or run `onItemClick`. */
  itemClick: (entry: Entry<T>) => "select" | "link" | "callback";
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  /** Applies a selection gesture to an item. */
  select: (gesture: SelectionGesture) => void;
  setSelectedKeys: (keys: readonly string[]) => void;
  /** A click or tap on an item: item click, or selection with modifiers. */
  activate: (entry: Entry<T>, modifiers: { toggle: boolean; range: boolean }) => void;
  /** A right-click, cross-slide or other secondary selection gesture: toggles the item. */
  toggle: (entry: Entry<T>) => void;
  focusItem: (key: string, scroll?: boolean) => void;
  onItemFocus: (key: string) => void;
  /** Starts dragging an item; the pointer is tracked on the window until it is released. */
  beginDrag: (entry: Entry<T>, pointer: PointerStart, origin: { x: number; y: number }) => void;
  /** Moves an item by keyboard (Alt+arrow) or a command, with motion and an announcement. */
  reorder: (from: number, to: number) => void;
}

const typeaheadTimeout = 500;
const autoScrollEdge = 48;
const autoScrollSpeed = 12;

/**
 * Use the same selection modes, item clicks, and move actions across Metro collections such as ListView and
 * GridView. One listbox item has the tab stop. Arrow keys move focus in two directions on grids. Typing finds an
 * item. Drag or use the keyboard to move items and announce their new position.
 */
export function useItemsView<T>(options: ItemsViewOptions<T>): ItemsView<T> {
  const {
    root,
    scroller,
    entries,
    cells,
    axis,
    rtl,
    selectionMode,
    itemClickEnabled,
    toggleOnClick = false,
    reorderable,
    messages,
    pageLines,
    scrollToIndex,
  } = options;
  const order = useMemo(() => entries.map((entry) => entry.key), [entries]);
  const indexOf = useMemo(() => new Map(order.map((key, index) => [key, index])), [order]);

  const [rawSelected, setRawSelected] = useControllableState<readonly string[]>({
    value: options.selectedKeys,
    defaultValue: options.defaultSelectedKeys ?? [],
    onChange: options.onSelectionChange,
  });
  const selectedKeys = useMemo(
    () => (selectionMode === "none" ? [] : pruneSelection(rawSelected, order)),
    [rawSelected, order, selectionMode],
  );
  const selected = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const anchor = useRef<string | null>(null);

  const [focusKey, setFocusKey] = useState<string | null>(null);
  const pendingFocus = useRef<string | null>(null);
  const liveFocus = focusKey !== null && indexOf.has(focusKey) ? focusKey : null;
  const tabKey = liveFocus ?? selectedKeys[0] ?? order[0] ?? null;
  const focusIndex = tabKey === null ? -1 : (indexOf.get(tabKey) ?? -1);

  const [drag, setDrag] = useState<DragState | null>(null);
  const reordering = useRef(false);
  const [announcement, announce] = useAnnouncer();
  const search = useRef({ text: "", time: 0 });

  const itemClick = useEvent((entry: Entry<T>): "select" | "link" | "callback" => {
    if (!itemClickEnabled) return "select";
    if (options.onItemClick) return "callback";
    return options.getItemHref?.(entry.item, entry.key) === undefined ? "select" : "link";
  });

  const select = useEvent((gesture: SelectionGesture) => {
    const next = applySelection(selectionMode, { selected: selectedKeys, anchor: anchor.current }, order, gesture);
    anchor.current = next.anchor;
    if (next.selected !== selectedKeys) setRawSelected(next.selected);
  });

  const element = useCallback(
    (key: string): HTMLElement | null =>
      root.current?.querySelector<HTMLElement>(`[${ITEM_KEY}="${CSS.escape(key)}"]`) ?? null,
    [root],
  );

  const focusItem = useEvent((key: string, scroll = true) => {
    const index = indexOf.get(key);
    if (index === undefined) return;
    pendingFocus.current = key;
    setFocusKey(key);
    if (scroll) scrollToIndex(index);
    const target = element(key);
    if (target && document.activeElement !== target) target.focus({ preventScroll: true });
  });

  // A focus request can land before a virtualized item is rendered; finish it after the commit (retrying for a
  // few frames while a scroll-to-index settles).
  useLayoutEffect(() => {
    const key = pendingFocus.current;
    if (key === null) return;
    let frame = 0;
    let attempts = 0;
    const attempt = (): void => {
      if (pendingFocus.current !== key) return;
      const target = element(key);
      if (target) {
        pendingFocus.current = null;
        if (document.activeElement !== target) target.focus({ preventScroll: true });
      } else if (attempts < 10) {
        attempts += 1;
        frame = requestAnimationFrame(attempt);
      }
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  });

  const activate = useEvent((entry: Entry<T>, { toggle, range }: { toggle: boolean; range: boolean }) => {
    if ((toggle || range) && selectionMode !== "none") {
      select({ key: entry.key, toggle, range });
      return;
    }
    if (itemClick(entry) !== "select") {
      anchor.current = entry.key;
      options.onItemClick?.(entry.item, entry.key);
      return;
    }
    select({ key: entry.key, toggle: toggleOnClick });
  });

  const toggle = useEvent((entry: Entry<T>) => {
    if (selectionMode === "none") return;
    select({ key: entry.key, toggle: true });
  });

  const reorder = useEvent((from: number, to: number) => {
    const entry = entries[from];
    if (!entry || !reorderable || from === to || to < 0 || to >= entries.length) return;
    reordering.current = true;
    try {
      animateCollectionChange(root.current, () => options.onReorder?.(from, to));
    } finally {
      reordering.current = false;
    }
    announce(messages.moved(entry.label, to + 1, entries.length));
  });

  // Drag tracking (pointer on the window so the item may scroll or re-render underneath).
  const dragRef = useRef<{
    state: DragState;
    origin: { x: number; y: number };
    scroll: { x: number; y: number };
    order: readonly string[];
    label: string;
  } | null>(null);
  const stopDrag = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const view = root.current;
    return () => {
      stopDrag.current?.();
      if (view) cancelCollectionMotion(view);
    };
  }, [root]);

  useLayoutEffect(() => {
    const active = dragRef.current;
    if (!active) return;
    if (
      reorderable &&
      (active.order === order ||
        (active.order.length === order.length && active.order.every((key, index) => key === order[index])))
    )
      return;
    stopDrag.current?.();
    announce(messages.canceled(active.label));
  }, [announce, messages, order, reorderable]);

  const dropIndexAt = useEvent((x: number, y: number, from: number) =>
    options.dropIndexAt ? options.dropIndexAt(x, y, from) : from,
  );

  const beginDrag = useEvent((entry: Entry<T>, event: PointerStart, origin: { x: number; y: number }) => {
    if (!reorderable || dragRef.current) return;
    const sourceIndex = indexOf.get(entry.key);
    if (sourceIndex === undefined) return;
    const source = element(entry.key);
    const dragOrigin = { ...origin };
    if (source) {
      const visible = source.getBoundingClientRect();
      clearMotion(source);
      const slot = source.getBoundingClientRect();
      dragOrigin.x += slot.left - visible.left;
      dragOrigin.y += slot.top - visible.top;
    }
    const pane = scroller.current;
    const scrollStart = { x: pane?.scrollLeft ?? 0, y: pane?.scrollTop ?? 0 };
    let pointer = { x: event.clientX, y: event.clientY };
    let cancelFrame: (() => void) | undefined;
    const pointerId = event.pointerId;

    const update = (): void => {
      const current = dragRef.current;
      if (!current) return;
      const scroll = { x: pane?.scrollLeft ?? 0, y: pane?.scrollTop ?? 0 };
      const next: DragState = {
        ...current.state,
        to: dropIndexAt(pointer.x, pointer.y, current.state.from),
        x: pointer.x - current.origin.x + (scroll.x - current.scroll.x),
        y: pointer.y - current.origin.y + (scroll.y - current.scroll.y),
      };
      current.state = next;
      setDrag(next);
    };

    const tick = (): void => {
      cancelFrame = undefined;
      const current = dragRef.current;
      if (!pane || !current || current.state.to === null) return;
      const rect = pane.getBoundingClientRect();
      const along = axis === "vertical" ? pointer.y : pointer.x;
      const start = axis === "vertical" ? rect.top : rect.left;
      const end = axis === "vertical" ? rect.bottom : rect.right;
      let step = 0;
      if (along < start + autoScrollEdge) step = -autoScrollSpeed;
      else if (along > end - autoScrollEdge) step = autoScrollSpeed;
      if (step === 0) return;
      const scroll = axis === "vertical" ? "scrollTop" : "scrollLeft";
      const before = pane[scroll];
      pane[scroll] += step;
      if (pane[scroll] === before) return;
      update();
      cancelFrame = scheduleMotionFrame(tick);
    };

    const move = (next: PointerEvent): void => {
      if (next.pointerId !== pointerId) return;
      next.preventDefault();
      pointer = { x: next.clientX, y: next.clientY };
      update();
      cancelFrame ??= scheduleMotionFrame(tick);
    };
    const finish = (commit: boolean): void => {
      const current = dragRef.current;
      cleanup();
      if (!current) return;
      const { from, to, key } = current.state;
      const { label } = current;
      if (commit && to !== null && to !== from) {
        // animateCollectionChange slides the item from where it was dropped into its new slot.
        reorder(from, to);
      } else {
        announce(commit && to === from ? messages.moved(label, from + 1, entries.length) : messages.canceled(label));
        // A drop outside the collection cancels: the item returns to its slot.
        const item = element(key);
        if (item)
          void run(item, [{ translate: `${current.state.x}px ${current.state.y}px` }, { translate: "0 0" }], {
            duration: 333,
            easing: "cubic-bezier(0.1, 0.9, 0.2, 1)",
          });
      }
      focusItem(key, false);
    };
    const up = (next: PointerEvent): void => {
      if (next.pointerId !== pointerId) return;
      pointer = { x: next.clientX, y: next.clientY };
      // Pointerup can carry a final position that the drop's first measurement must include.
      flushSync(update);
      finish(true);
    };
    const cancel = (next: PointerEvent): void => {
      if (next.pointerId === pointerId) finish(false);
    };
    // Once an item is lifted, touch moves drag it instead of panning the page.
    const hold = (next: TouchEvent): void => {
      if (next.cancelable) next.preventDefault();
    };
    const key = (next: KeyboardEvent): void => {
      if (next.key !== "Escape") return;
      next.preventDefault();
      next.stopPropagation();
      finish(false);
    };
    const cleanup = (): void => {
      cancelFrame?.();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("touchmove", hold);
      dragRef.current = null;
      stopDrag.current = null;
      setDrag(null);
    };

    const state: DragState = { key: entry.key, from: sourceIndex, to: sourceIndex, x: 0, y: 0 };
    dragRef.current = { state, origin: dragOrigin, scroll: scrollStart, order, label: entry.label };
    stopDrag.current = cleanup;
    setDrag(state);
    announce(messages.grabbed(entry.label));
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
    window.addEventListener("touchmove", hold, { passive: false });
    update();
    cancelFrame = scheduleMotionFrame(tick);
  });

  const onKeyDown = useEvent((event: ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target;
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      !(target instanceof HTMLElement) ||
      !target.hasAttribute(ITEM_KEY) ||
      target.closest('[role="listbox"]') !== event.currentTarget
    )
      return;
    const key = target.getAttribute(ITEM_KEY) ?? "";
    const index = indexOf.get(key);
    if (index === undefined) return;
    const entry = entries[index];
    if (!entry || dragRef.current) return;
    const ctrl = event.ctrlKey || event.metaKey;
    const multi = selectionMode === "multiple" || selectionMode === "extended";

    const move = keyToMove(event.key, axis, rtl);
    if (move) {
      if (event.altKey && (!reorderable || move === "first" || move === "last")) return;
      const next = moveFocus(cells, index, move, pageLines());
      event.preventDefault();
      const nextEntry = entries[next];
      if (!nextEntry || next === index) return;
      if (event.altKey) {
        reorder(index, next);
        focusItem(key);
        return;
      }
      focusItem(nextEntry.key);
      if (event.shiftKey && multi) {
        if (anchor.current === null || !indexOf.has(anchor.current)) anchor.current = key;
        select({ key: nextEntry.key, range: true, toggle: selectionMode === "extended" && ctrl });
      } else if (
        !ctrl &&
        itemClick(nextEntry) === "select" &&
        (selectionMode === "single" || selectionMode === "extended")
      ) {
        // Selection follows focus in single and extended modes; Ctrl+arrow moves focus only.
        select({ key: nextEntry.key });
      }
      return;
    }

    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      if (selectionMode === "none") return;
      if (event.shiftKey && multi) select({ key, range: true, toggle: ctrl });
      else select({ key, toggle: true });
      return;
    }
    if (event.key === "Enter") {
      // A link item without a click handler follows its link natively.
      const action = itemClick(entry);
      if (action === "link") return;
      event.preventDefault();
      if (action === "callback") activate(entry, { toggle: false, range: false });
      else if (selectionMode !== "none") select({ key, toggle: toggleOnClick || selectionMode === "multiple" });
      return;
    }
    if (ctrl && (event.key === "a" || event.key === "A")) {
      if (!multi) return;
      event.preventDefault();
      setRawSelected(selectAll(selectionMode, order, selectedKeys));
      return;
    }
    if (event.key.length === 1 && !ctrl && !event.altKey && event.key !== " ") {
      const now = event.timeStamp;
      const text = now - search.current.time > typeaheadTimeout ? event.key : search.current.text + event.key;
      search.current = { text, time: now };
      const found = typeahead(
        entries.map((item) => item.label),
        index,
        text,
      );
      const foundEntry = entries[found];
      if (!foundEntry) return;
      event.preventDefault();
      focusItem(foundEntry.key);
      if (itemClick(foundEntry) === "select" && (selectionMode === "single" || selectionMode === "extended"))
        select({ key: foundEntry.key });
    }
  });

  return {
    selected,
    selectedKeys,
    focusKey: liveFocus,
    tabKey,
    focusIndex,
    drag,
    reordering,
    announcement,
    multiselectable: selectionMode === "multiple" || selectionMode === "extended",
    itemClick,
    onKeyDown,
    select,
    setSelectedKeys: setRawSelected,
    activate,
    toggle,
    focusItem,
    onItemFocus: setFocusKey,
    beginDrag,
    reorder,
  };
}
