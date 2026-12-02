import {
  classes,
  mergeRefs,
  useControllableState,
  useMetroDirection,
  useMetroPlatform,
  useSize,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import type { KeyboardEvent, ReactElement, ReactNode, Ref } from "react";

import { fitLanes } from "../grid-view/layout.js";
import { CollectionItem } from "../shared/collection-item.js";
import { useCssLengths, useGridPosition, useLoadMore } from "../shared/hooks.js";
import type { GridPositionRef } from "../shared/hooks.js";
import { listCells, wrapCells } from "../shared/navigation.js";
import type { Cell } from "../shared/navigation.js";
import { Announcer, SelectionCheck, SelectionCorner } from "../shared/parts.js";
import { defaultMessages, flatten } from "../shared/types.js";
import type { Entry, FlatGroup, ItemGroup, ListViewCommonProps } from "../shared/types.js";
import { useItemsView } from "../shared/use-items-view.js";

/** How users start selecting in `multiple` mode. */
export type SelectionEntry = "always" | "edge";

export interface ListCollectionProps<T> extends ListViewCommonProps<T> {
  /** Estimated row height in CSS px before rows are measured. */
  estimatedItemSize?: number | undefined;
  /** Keep the current group's header pinned to the top while the group scrolls (default `true`). */
  stickyHeaders?: boolean | undefined;
  /**
   * `always` (default): items can be selected at any time. `edge` (phone multiselect): selection mode starts
   * when the user taps the start edge of an item or presses Space; check boxes then slide in, taps toggle
   * items, and the mode ends when the selection empties or on Escape.
   */
  selectionEntry?: SelectionEntry | undefined;
  /** Selection mode is active (`edge` entry). */
  selecting?: boolean | undefined;
  defaultSelecting?: boolean | undefined;
  onSelectingChange?: ((selecting: boolean) => void) | undefined;
  /** Leave out groups that have no items (by default their headers show). */
  hideEmptyGroups?: boolean | undefined;
  /** Runs with the keys of items currently rendered (they enter and leave as the list is virtualized). */
  onRenderedItemsChange?: ((keys: readonly string[]) => void) | undefined;
  /** Scrolls to and focuses this item when the list first mounts, for example when restoring a page. */
  initialItemKey?: string | undefined;
}

/** Internal extensions used by GroupedList. */
export interface ListCollectionInternals<T> {
  rootClassName: string;
  layout: "list" | "grid";
  /** Grid cell size; measured from the first item when a dimension is missing. */
  cellSize?: { readonly width?: number | undefined; readonly height?: number | undefined } | undefined;
  /** `logical`: cell size in platform px (scaled on phone); `css`: CSS px. */
  cellUnit?: "logical" | "css" | undefined;
  gridPosition?: GridPositionRef | undefined;

  renderHeader?: ((group: ItemGroup<T>, index: number, sticky: boolean) => ReactNode) | undefined;
  controller?: Ref<ListController> | undefined;
}

export interface ListController {
  /** Scrolls a group's header to the top and focuses its first item. */
  showGroup: (key: string) => void;
}

const cssLengths = ["--metro-list-view-gap", "--metro-list-view-grid-gap", "--metro-wp"] as const;

type Row<T> =
  | { readonly kind: "header"; readonly group: number }
  | { readonly kind: "items"; readonly group: number; readonly entries: readonly Entry<T>[] };

/** Vertical virtualized collection behind ListView and GroupedList. */
export function ListCollection<T>({
  items,
  groups,
  getKey,
  getLabel,
  renderItem,
  renderGroupHeader,
  selectionMode = "single",
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  onItemClick,
  getItemHref,
  reorderable = false,
  onReorder,
  hasMoreItems = false,
  onLoadMoreItems,
  loadMoreThreshold = 0,
  messages,
  estimatedItemSize = 64,
  stickyHeaders = true,
  selectionEntry = "always",
  selecting: selectingProp,
  defaultSelecting = false,
  onSelectingChange,
  hideEmptyGroups = false,
  onRenderedItemsChange,
  initialItemKey,
  rootClassName,
  layout,
  cellSize,
  cellUnit = "logical",
  gridPosition,
  renderHeader,
  controller,
  ref,
  className,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: ListCollectionProps<T> & ListCollectionInternals<T>): ReactElement {
  const platform = useMetroPlatform();
  const rtl = useMetroDirection() === "rtl";
  const rootRef = useRef<HTMLDivElement | null>(null);
  const attachRoot = useMemo(() => mergeRefs(rootRef, ref), [ref]);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const grouped = groups !== undefined;
  const grid = layout === "grid";
  const canReorder = reorderable && !grouped;
  const multi = selectionMode === "multiple" || selectionMode === "extended";
  const edge = selectionEntry === "edge" && multi;

  const [selectingState, setSelecting] = useControllableState({
    value: selectingProp,
    defaultValue: defaultSelecting,
    onChange: onSelectingChange,
  });
  const selecting = edge ? selectingState : true;

  const flat = useMemo(
    () => flatten(items, groups, getKey, getLabel, hideEmptyGroups),
    [items, groups, getKey, getLabel, hideEmptyGroups],
  );
  const lengths = useCssLengths(viewportRef, cssLengths);
  const gap = lengths.get("--metro-list-view-gap") ?? 0;
  const gridGap = lengths.get("--metro-list-view-grid-gap") ?? 0;
  const wp = lengths.get("--metro-wp") ?? 1;
  const viewportWidth = useSize(viewportRef).width;
  const probeRef = useRef<HTMLDivElement | null>(null);
  const probe = useSize(probeRef);
  const scale = cellUnit === "logical" ? wp : 1;
  const needsProbe = grid && (cellSize?.width === undefined || cellSize.height === undefined);
  const cellWidth = cellSize?.width === undefined ? probe.width : cellSize.width * scale;
  const cellHeight = cellSize?.height === undefined ? probe.height : cellSize.height * scale;
  const lanes = grid ? fitLanes(viewportWidth, cellWidth, gridGap) : 1;

  const { rows, cells, rowOfItem, headerRows } = useMemo(() => {
    const result: Row<T>[] = [];
    const cellList: Cell[] = [];
    const itemRows: number[] = [];
    const headers: number[] = [];
    flat.groups.forEach((group, index) => {
      if (grouped) {
        headers.push(result.length);
        result.push({ kind: "header", group: index });
      }
      const size = grid ? lanes : 1;
      for (let start = 0; start < group.entries.length; start += size) {
        const entries = group.entries.slice(start, start + size);
        for (const entry of entries) itemRows[entry.index] = result.length;
        result.push({ kind: "items", group: index, entries });
      }
      const nextLine = (cellList.at(-1)?.line ?? -1) + 1;
      if (grid) cellList.push(...wrapCells(group.entries.length, lanes, nextLine));
    });
    return {
      rows: result,
      cells: grid ? cellList : listCells(flat.entries.length),
      rowOfItem: itemRows,
      headerRows: headers,
    };
  }, [flat, grouped, grid, lanes]);

  const pinned = useRef({ focus: -1, drag: -1 });
  // oxlint-disable-next-line react/incompatible-library -- the virtualizer keeps mutable state; this component is not memoized by the compiler
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: rows.length,
    getScrollElement: () => viewportRef.current,
    estimateSize: (index) =>
      rows[index]?.kind === "header" ? 56 : grid ? cellHeight || estimatedItemSize : estimatedItemSize,
    getItemKey: (index) => {
      const row = rows[index];
      if (!row) return index;
      return row.kind === "header"
        ? `group:${flat.groups[row.group]?.group.key ?? index}`
        : `item:${row.entries[0]?.key ?? index}`;
    },
    gap: grid ? gridGap : gap,
    overscan: 6,
    rangeExtractor: (range) => {
      const indexes = new Set<number>();
      const start = Math.max(0, range.startIndex - range.overscan);
      const end = Math.min(range.count - 1, range.endIndex + range.overscan);
      for (let index = start; index <= end; index += 1) indexes.add(index);
      // Keep the focused and dragged items rendered so focus and pointer tracking survive scrolling.
      const { focus, drag } = pinned.current;
      if (focus >= 0 && rowOfItem[focus] !== undefined) indexes.add(rowOfItem[focus]);
      if (drag >= 0 && rowOfItem[drag] !== undefined) indexes.add(rowOfItem[drag]);
      if (stickyHeaders) {
        const header = headerRows.findLast((index) => index <= range.startIndex);
        if (header !== undefined) indexes.add(header);
      }
      return Array.from(indexes).toSorted((a, b) => a - b);
    },
  });

  const scrollToItem = (index: number, align: "auto" | "start" = "auto"): void => {
    const rowIndex = rowOfItem[index] ?? index;
    const row = rows[rowIndex];
    if (stickyHeaders && row?.kind === "items") {
      const item = virtualizer.measurementsCache[rowIndex];
      const header = virtualizer.measurementsCache[headerRows[row.group] ?? -1];
      const offset = viewportRef.current?.scrollTop ?? 0;
      if (item && header && (align === "start" || item.start < offset + header.size)) {
        virtualizer.scrollToOffset(Math.max(header.start, item.start - header.size));
        return;
      }
    }
    virtualizer.scrollToIndex(rowIndex, { align });
  };

  const view = useItemsView<T>({
    root: rootRef,
    scroller: viewportRef,
    entries: flat.entries,
    cells,
    axis: "vertical",
    rtl,
    selectionMode,
    selectedKeys,
    defaultSelectedKeys,
    onSelectionChange: (keys) => {
      onSelectionChange?.(keys);
      if (edge) setSelecting(keys.length > 0);
    },
    itemClickEnabled: (onItemClick !== undefined || getItemHref !== undefined) && !(edge && selecting),
    getItemHref,
    toggleOnClick: edge && selecting,
    onItemClick,
    reorderable: canReorder,
    onReorder: (from, to) => {
      const entry = flat.entries[from];
      if (!entry) return;
      const next = flat.entries.map((item) => item.item);
      next.splice(to, 0, ...next.splice(from, 1));
      onReorder?.({ item: entry.item, key: entry.key, from, to, items: next });
    },
    messages: { ...defaultMessages, ...messages },
    pageLines: () => {
      const viewport = viewportRef.current;
      const top = viewport?.scrollTop ?? 0;
      const bottom = top + (viewport?.clientHeight ?? 0);
      const visible = virtualizer
        .getVirtualItems()
        .filter((item) => rows[item.index]?.kind === "items" && item.start >= top && item.end <= bottom);
      return Math.max(1, visible.length - 1);
    },
    scrollToIndex: scrollToItem,
    dropIndexAt: (x, y) => {
      const viewport = viewportRef.current;
      if (!viewport) return null;
      const bounds = viewport.getBoundingClientRect();
      // Dropping outside the list (with a little slack along the scroll edges) cancels the move.
      if (x < bounds.left || x > bounds.right || y < bounds.top - 24 || y > bounds.bottom + 24) return null;
      const offset = y - bounds.top + viewport.scrollTop;
      const lane = grid
        ? Math.max(0, Math.floor(((rtl ? bounds.right - x : x - bounds.left) + gridGap / 2) / (cellWidth + gridGap)))
        : 0;
      let target = 0;
      for (const measurement of virtualizer.measurementsCache) {
        const row = rows[measurement.index];
        if (row?.kind !== "items") continue;
        target = row.entries[Math.min(lane, row.entries.length - 1)]?.index ?? target;
        if (offset < measurement.end) break;
      }
      return target;
    },
  });
  pinned.current = { focus: view.focusIndex, drag: view.drag?.from ?? -1 };

  // Edge entry: leaving selection mode clears the selection; a selection made from outside (for example, Select all)
  // enters selection mode.
  const { selectedKeys: currentKeys, setSelectedKeys } = view;
  const previous = useRef({ edge: false, selecting, count: 0 });
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { edge, selecting, count: currentKeys.length };
    if (!edge) return;
    if (before.edge && before.selecting && !selecting && currentKeys.length > 0) setSelectedKeys([]);
    else if (!selecting && (!before.edge || before.count === 0) && currentKeys.length > 0) setSelecting(true);
    else if (selecting && before.count > 0 && currentKeys.length === 0) setSelecting(false);
  }, [edge, selecting, currentKeys, setSelectedKeys, setSelecting]);

  useGridPosition(
    gridPosition,
    viewportRef,
    "vertical",
    viewportWidth > 0 && cellWidth > 0 && cellHeight > 0,
    (key, focus) => {
      const entry = flat.entries.find((item) => item.key === key);
      if (!entry) return;
      scrollToItem(entry.index, "start");
      if (focus) view.focusItem(key, false);
    },
  );

  useLoadMore({
    viewport: viewportRef,
    axis: "vertical",
    enabled: hasMoreItems,
    count: flat.entries.length,
    threshold: loadMoreThreshold,
    onLoadMore: onLoadMoreItems,
  });

  useImperativeHandle(
    controller,
    () => ({
      showGroup: (key) => {
        const group = flat.groups.findIndex((candidate) => candidate.group.key === key);
        const headerRow = headerRows[group];
        if (headerRow === undefined) return;
        virtualizer.scrollToIndex(headerRow, { align: "start" });
        const first = flat.groups[group]?.entries[0];
        if (first) view.focusItem(first.key, false);
      },
    }),
    [headerRows, virtualizer, flat, view],
  );

  const initialFocus = useRef(initialItemKey);
  const { focusItem } = view;
  useEffect(() => {
    const key = initialFocus.current;
    if (key === undefined) return;
    initialFocus.current = undefined;
    focusItem(key);
  }, [focusItem]);

  const virtualRows = virtualizer.getVirtualItems();
  const renderedKeys = virtualRows.flatMap((virtualRow) => {
    const row = rows[virtualRow.index];
    return row?.kind === "items" ? row.entries.map((entry) => entry.key) : [];
  });
  const previousRenderedKeys = useRef<readonly string[] | null>(null);
  useEffect(() => {
    if (!onRenderedItemsChange) return;
    const previousKeys = previousRenderedKeys.current;
    if (previousKeys?.length === renderedKeys.length && previousKeys.every((key, index) => key === renderedKeys[index]))
      return;
    previousRenderedKeys.current = renderedKeys;
    onRenderedItemsChange(renderedKeys);
  });

  // Sticky header: the header of the group that covers the top edge of the viewport.
  const measurements = virtualizer.measurementsCache;
  const totalSize = virtualizer.getTotalSize();
  const stickyRow =
    grouped && stickyHeaders
      ? headerRows.findLast(
          (index) => (measurements[index]?.start ?? Number.POSITIVE_INFINITY) <= (virtualizer.scrollOffset ?? 0),
        )
      : undefined;

  const dragged = view.drag;
  const draggedSize = dragged ? (virtualizer.measurementsCache[rowOfItem[dragged.from] ?? -1]?.size ?? 0) + gap : 0;
  // Grid slot of an item: its lane and the top of its row.
  const slot = (index: number): { x: number; y: number } => {
    const rowIndex = rowOfItem[index] ?? 0;
    const row = rows[rowIndex];
    const lane = row?.kind === "items" ? index - (row.entries[0]?.index ?? index) : 0;
    return { x: lane * (cellWidth + gridGap), y: virtualizer.measurementsCache[rowIndex]?.start ?? 0 };
  };
  // Neighbors between the drag source and the drop slot move one slot toward the source.
  const shiftOf = (index: number): { x: number; y: number } | null => {
    if (!dragged || dragged.to === null || index === dragged.from) return null;
    const { from, to } = dragged;
    const target = from < index && index <= to ? index - 1 : to <= index && index < from ? index + 1 : index;
    if (target === index) return null;
    if (!grid) return { x: 0, y: target < index ? -draggedSize : draggedSize };
    const here = slot(index);
    const there = slot(target);
    return { x: (there.x - here.x) * (rtl ? -1 : 1), y: there.y - here.y };
  };

  const header = (group: FlatGroup<T>, sticky: boolean): ReactNode =>
    renderHeader?.(group.group, flat.groups.indexOf(group), sticky) ??
    renderGroupHeader?.(group.group) ??
    group.group.label ??
    group.group.key;
  const byGroup = new Map<number, typeof virtualRows>();
  for (const virtualRow of virtualRows) {
    const row = rows[virtualRow.index];
    if (!row) continue;
    const list = byGroup.get(row.group);
    if (list) list.push(virtualRow);
    else byGroup.set(row.group, [virtualRow]);
  }
  const phoneCheck = platform === "phone" && multi;

  const renderEntry = (entry: Entry<T>, style: MetroStyle, measureIndex?: number): ReactNode => {
    const isDragged = dragged?.key === entry.key;
    const shift = shiftOf(entry.index);
    const translate = isDragged ? `${dragged.x}px ${dragged.y}px` : shift ? `${shift.x}px ${shift.y}px` : undefined;
    return (
      <CollectionItem
        key={entry.key}
        ref={measureIndex === undefined ? undefined : virtualizer.measureElement}
        view={view}
        entry={entry}
        axis="vertical"
        platform={platform}
        className={`${rootClassName}-item`}
        href={getItemHref?.(entry.item, entry.key)}
        selectable={selectionMode !== "none"}
        reorderable={canReorder}
        count={flat.entries.length}
        style={style}
        shift={translate}
        phoneSelecting={phoneCheck ? selecting : undefined}
        chrome={platform === "phone" ? phoneCheck ? <SelectionCheck /> : null : <SelectionCorner />}
        measureIndex={measureIndex}
        groupAnchor={grouped ? flat.groups[entry.group]?.group.key : undefined}
        edgeEntry={edge && !selecting}
      >
        {renderItem(entry.item, {
          index: entry.index,
          selected: view.selected.has(entry.key),
          focused: view.focusKey === entry.key,
          dragging: isDragged,
        })}
      </CollectionItem>
    );
  };

  const renderRow = (virtualRow: (typeof virtualRows)[number]): ReactNode => {
    const row = rows[virtualRow.index];
    if (!row) return null;
    if (row.kind === "header") {
      const group = flat.groups[row.group];
      if (!group) return null;
      const sticky = virtualRow.index === stickyRow;
      const nextHeader = measurements[headerRows[row.group + 1] ?? -1];
      return (
        <div
          key={virtualRow.key}
          className={classes("metro-list-header-slot", sticky && `${rootClassName}-sticky`)}
          data-pin={stickyHeaders || undefined}
          style={{ insetBlockStart: virtualRow.start, blockSize: (nextHeader?.start ?? totalSize) - virtualRow.start }}
        >
          <div
            ref={virtualizer.measureElement}
            data-index={virtualRow.index}
            className={`${rootClassName}-header`}
            aria-hidden={renderHeader ? undefined : true}
            data-first={row.group === 0 || undefined}
            data-sticky={sticky || undefined}
            data-metro-anchor={group.group.key}
          >
            {header(group, sticky)}
          </div>
        </div>
      );
    }
    if (!grid) {
      const [entry] = row.entries;
      return entry ? renderEntry(entry, { insetBlockStart: virtualRow.start }, virtualRow.index) : null;
    }
    return (
      <div
        key={virtualRow.key}
        ref={virtualizer.measureElement}
        data-index={virtualRow.index}
        className={`${rootClassName}-row`}
        style={{ insetBlockStart: virtualRow.start, blockSize: cellHeight || undefined }}
      >
        {row.entries.map((entry) =>
          renderEntry(entry, { inlineSize: cellWidth || undefined, blockSize: cellHeight || undefined }),
        )}
      </div>
    );
  };

  return (
    <div
      ref={attachRoot}
      {...props}
      className={classes(rootClassName, className)}
      data-platform={platform}
      data-layout={layout}
      data-selection-mode={selectionMode}
      data-selecting={(multi && selecting) || undefined}
      data-edge-entry={edge || undefined}
      data-dragging={dragged ? true : undefined}
    >
      <div ref={viewportRef} className={`${rootClassName}-viewport`}>
        <div className={`${rootClassName}-canvas`} style={{ blockSize: totalSize }}>
          {/* Headers sit beside the listbox (they may be buttons, which a listbox cannot contain). */}
          {virtualRows.filter((virtualRow) => rows[virtualRow.index]?.kind === "header").map(renderRow)}
          <div
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <select> cannot hold rich, virtualized items
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            aria-multiselectable={view.multiselectable || undefined}
            className={`${rootClassName}-listbox`}
            onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
              onKeyDown?.(event);
              if (event.defaultPrevented) return;
              if (event.key === "Escape" && edge && selecting) {
                event.preventDefault();
                setSelecting(false);
                return;
              }
              view.onKeyDown(event);
            }}
          >
            {Array.from(byGroup, ([group, groupRows]) => {
              const itemRows = groupRows.filter((virtualRow) => rows[virtualRow.index]?.kind === "items");
              if (itemRows.length === 0) return null;
              return grouped ? (
                <div
                  key={flat.groups[group]?.group.key ?? group}
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- groups of options inside a listbox
                  role="group"
                  aria-label={flat.groups[group]?.group.label ?? flat.groups[group]?.group.key}
                  className={`${rootClassName}-group`}
                >
                  {itemRows.map(renderRow)}
                </div>
              ) : (
                itemRows.map(renderRow)
              );
            })}
          </div>
        </div>
      </div>
      {needsProbe && flat.entries[0] && (
        // The first item, measured off-screen, sizes every cell if you leave out the cell size.
        <div ref={probeRef} className="metro-collection-probe" aria-hidden="true" inert>
          <div className="metro-collection-item-body">
            {renderItem(flat.entries[0].item, { index: 0, selected: false, focused: false, dragging: false })}
          </div>
        </div>
      )}
      <Announcer message={view.announcement} />
    </div>
  );
}
