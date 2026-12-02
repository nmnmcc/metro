import { classes, mergeRefs, useMetroDirection, useSize } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement, ReactNode } from "react";

import { CollectionItem } from "../shared/collection-item.js";
import { useCssLengths, useGridPosition, useLoadMore } from "../shared/hooks.js";
import { Announcer, SelectionCorner } from "../shared/parts.js";
import { defaultMessages, flatten } from "../shared/types.js";
import { useItemsView } from "../shared/use-items-view.js";
import { GroupHeader } from "./group-header.js";
import { fitLanes, layoutGrid, slotIndex } from "./layout.js";
import type { GridLayoutProps } from "./layout.js";

const cssLengths = [
  "--metro-grid-view-gap",
  "--metro-grid-view-group-gap",
  "--metro-grid-view-header",
  "--metro-grid-view-start",
  "--metro-grid-view-end",
] as const;
const emptyGroupWidth = 160;

/**
 * Desktop GridView: columns fill from top to bottom and the grid pans sideways, with groups side by side under
 * their headers. Only columns near the view are rendered.
 */
export function DesktopGridView<T>({
  items,
  groups,
  getKey,
  getLabel,
  renderItem,
  renderGroupHeader,
  selectionMode = "single",
  selectedKeys,
  onSelectionChange,
  onItemClick,
  getItemHref,
  reorderable = false,
  onReorder,
  hasMoreItems = false,
  onLoadMoreItems,
  loadMoreThreshold = 0,
  messages,
  cellWidth: cellWidthProp,
  cellHeight: cellHeightProp,
  maxRows,
  pageInset = false,
  onGroupHeaderClick,
  gridPosition,
  ref,
  className,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: GridLayoutProps<T>): ReactElement {
  const rtl = useMetroDirection() === "rtl";
  const rootRef = useRef<HTMLDivElement | null>(null);
  const attachRoot = useMemo(() => mergeRefs(rootRef, ref), [ref]);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const grouped = groups !== undefined;
  const canReorder = reorderable && !grouped;
  const flat = useMemo(() => flatten(items, groups, getKey, getLabel), [items, groups, getKey, getLabel]);

  const lengths = useCssLengths(viewportRef, cssLengths);
  const gap = lengths.get("--metro-grid-view-gap") ?? 0;
  const groupGap = lengths.get("--metro-grid-view-group-gap") ?? 0;
  const headerSize = grouped ? (lengths.get("--metro-grid-view-header") ?? 0) : 0;
  const insetStart = lengths.get("--metro-grid-view-start") ?? 0;
  const insetEnd = lengths.get("--metro-grid-view-end") ?? 0;
  const viewport = useSize(viewportRef);
  const probe = useSize(probeRef);
  const empty = flat.entries.length === 0;
  const cellWidth = cellWidthProp ?? (empty ? emptyGroupWidth : probe.width);
  const cellHeight = cellHeightProp ?? probe.height;
  const measured = cellWidth > 0 && (empty || cellHeight > 0);
  const rows = fitLanes(viewport.height - headerSize, cellHeight, gap, maxRows);
  const layout = useMemo(
    () =>
      layoutGrid(
        flat.groups.map((group) => group.entries.length),
        rows,
        grouped,
      ),
    [flat, grouped, rows],
  );

  // Column extents: each column is a cell plus a gap; the last column of a group adds the group gap instead.
  const columnSizes = useMemo(
    () =>
      layout.columnGroups.map((group, column) => {
        const last = layout.columnGroups[column + 1] !== group;
        const final = column === layout.columns - 1;
        return cellWidth + (final ? 0 : last ? groupGap : gap);
      }),
    [layout, cellWidth, gap, groupGap],
  );
  const columnStarts = useMemo(() => {
    const starts: number[] = [];
    let offset = 0;
    for (const size of columnSizes) {
      starts.push(offset);
      offset += size;
    }
    return starts;
  }, [columnSizes]);

  const [headerKey, setHeaderKey] = useState<string | null>(null);
  const activeHeader = useMemo(
    () => (headerKey === null ? -1 : flat.groups.findIndex(({ group }) => group.key === headerKey)),
    [flat, headerKey],
  );
  const pinned = useRef({ focus: -1, drag: -1 });
  // oxlint-disable-next-line react/incompatible-library -- the virtualizer manages its own mutable state
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    horizontal: true,
    isRtl: rtl,
    count: measured ? layout.columns : 0,
    getScrollElement: () => viewportRef.current,
    estimateSize: (index) => columnSizes[index] ?? cellWidth,
    paddingStart: insetStart,
    paddingEnd: insetEnd,
    scrollPaddingStart: insetStart,
    scrollPaddingEnd: insetEnd,
    overscan: 3,
    rangeExtractor: (range) => {
      const indexes = new Set<number>();
      const start = Math.max(0, range.startIndex - range.overscan);
      const end = Math.min(range.count - 1, range.endIndex + range.overscan);
      for (let index = start; index <= end; index += 1) indexes.add(index);
      const { focus, drag } = pinned.current;
      for (const item of [focus, drag]) {
        const cell = layout.cells[item];
        if (item >= 0 && cell) indexes.add(cell.line);
      }
      if (activeHeader >= 0) {
        // Hold focus even if the header scrolls out of view, and keep its arrow-key targets mounted.
        for (const group of layout.groups.slice(Math.max(0, activeHeader - 1), activeHeader + 2)) {
          indexes.add(group.startColumn);
        }
      }
      return Array.from(indexes).toSorted((a, b) => a - b);
    },
  });
  // Column sizes change with the measured cell, the row count and the gaps; drop cached extents.
  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, columnSizes, insetStart, insetEnd]);

  const position = (index: number): { x: number; y: number } => {
    const cell = layout.cells[index];
    if (!cell) return { x: 0, y: 0 };
    return { x: insetStart + (columnStarts[cell.line] ?? 0), y: headerSize + cell.lane * (cellHeight + gap) };
  };

  const view = useItemsView<T>({
    root: rootRef,
    scroller: viewportRef,
    entries: flat.entries,
    cells: layout.cells,
    axis: "horizontal",
    rtl,
    selectionMode,
    selectedKeys,
    onSelectionChange,
    itemClickEnabled: onItemClick !== undefined || getItemHref !== undefined,
    onItemClick,
    getItemHref,
    reorderable: canReorder,
    onReorder: (from, to) => {
      const entry = flat.entries[from];
      if (!entry) return;
      const next = flat.entries.map((item) => item.item);
      next.splice(to, 0, ...next.splice(from, 1));
      onReorder?.({ item: entry.item, key: entry.key, from, to, items: next });
    },
    messages: { ...defaultMessages, ...messages },
    pageLines: () => Math.max(1, Math.floor((viewport.width + gap) / (cellWidth + gap)) - 1),
    scrollToIndex: (index) => {
      const cell = layout.cells[index];
      if (cell) virtualizer.scrollToIndex(cell.line, { align: "auto" });
    },
    dropIndexAt: (x, y) => {
      const element = viewportRef.current;
      if (!element) return null;
      const bounds = element.getBoundingClientRect();
      if (x < bounds.left - 24 || x > bounds.right + 24 || y < bounds.top || y > bounds.bottom) return null;
      const along = (rtl ? bounds.right - x : x - bounds.left) + Math.abs(element.scrollLeft) - insetStart;
      let column = 0;
      while (column < columnStarts.length - 1 && along >= (columnStarts[column + 1] ?? Number.POSITIVE_INFINITY))
        column += 1;
      const row = Math.floor((y - bounds.top - headerSize) / (cellHeight + gap));
      return slotIndex(layout, 0, column, Math.max(0, Math.min(rows - 1, row)), rows);
    },
  });
  pinned.current = { focus: view.focusIndex, drag: view.drag?.from ?? -1 };

  useGridPosition(gridPosition, viewportRef, "horizontal", measured && viewport.width > 0, (key, focus) => {
    const entry = flat.entries.find((item) => item.key === key);
    const cell = entry && layout.cells[entry.index];
    if (!cell) return;
    virtualizer.scrollToIndex(cell.line, { align: "start" });
    if (focus) view.focusItem(key, false);
  });

  useLoadMore({
    viewport: viewportRef,
    axis: "horizontal",
    enabled: hasMoreItems,
    count: flat.entries.length,
    threshold: loadMoreThreshold,
    onLoadMore: onLoadMoreItems,
  });

  // The mouse wheel pans the grid horizontally (vertical wheel deltas move along the pan axis).
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const wheel = (event: WheelEvent): void => {
      if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const direction = rtl ? -1 : 1;
      const offset = element.scrollLeft * direction;
      const end = element.scrollWidth - element.clientWidth;
      if (end <= 0 || (event.deltaY < 0 ? offset <= 1 : offset >= end - 1)) return;
      const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? element.clientWidth : 1;
      event.preventDefault();
      element.scrollBy({ left: event.deltaY * unit * direction });
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [rtl]);

  const dragged = view.drag;
  const offsetOf = (index: number): { x: number; y: number } | null => {
    if (!dragged || dragged.to === null || index === dragged.from) return null;
    const { from, to } = dragged;
    const target = from < index && index <= to ? index - 1 : to <= index && index < from ? index + 1 : index;
    if (target === index) return null;
    const here = position(index);
    const there = position(target);
    return { x: (there.x - here.x) * (rtl ? -1 : 1), y: there.y - here.y };
  };

  const virtualColumns = virtualizer.getVirtualItems();
  const visibleGroups = new Map<number, number[]>();
  for (const column of virtualColumns) {
    const group = layout.columnGroups[column.index];
    if (group === undefined) continue;
    const columns = visibleGroups.get(group);
    if (columns) columns.push(column.index);
    else visibleGroups.set(group, [column.index]);
  }
  const tabGroup = activeHeader >= 0 ? activeHeader : (flat.entries[view.focusIndex]?.group ?? 0);
  const first = flat.entries[0];

  const focusHeader = (group: number): boolean => {
    const key = flat.groups[group]?.group.key;
    const column = layout.groups[group]?.startColumn;
    if (key === undefined || column === undefined) return false;
    const header = rootRef.current?.querySelector<HTMLElement>(
      `.metro-grid-view-header[data-group="${CSS.escape(key)}"]`,
    );
    if (!header) return false;
    virtualizer.scrollToIndex(column, { align: "auto" });
    header.focus({ preventScroll: true });
    return true;
  };

  const renderGroup = (group: number, columns: number[], part: "header" | "items"): ReactNode => {
    const data = flat.groups[group];
    const geometry = layout.groups[group];
    if (!data || !geometry) return null;
    const start =
      insetStart + (columnStarts[geometry.startColumn] ?? (columnStarts.at(-1) ?? 0) + (columnSizes.at(-1) ?? 0));
    const width = Math.max(cellWidth, geometry.columns * (cellWidth + gap) - gap);
    const cells = columns.flatMap((column) => {
      const firstInColumn = geometry.firstItem + (column - geometry.startColumn) * rows;
      return data.entries.slice(firstInColumn - geometry.firstItem, firstInColumn - geometry.firstItem + rows);
    });
    if (part === "header")
      return (
        grouped && (
          <GroupHeader
            key={`header:${data.group.key}`}
            group={data.group}
            style={{ insetInlineStart: start, inlineSize: width, blockSize: headerSize }}
            tabbable={group === tabGroup}
            onClick={onGroupHeaderClick}
            onFocus={() => setHeaderKey(data.group.key)}
            onNavigate={(direction) => {
              if (direction === "items") {
                const firstEntry = data.entries[0];
                if (firstEntry) view.focusItem(firstEntry.key);
                return;
              }
              focusHeader(group + (direction === "next" ? 1 : -1));
            }}
          >
            {renderGroupHeader?.(data.group) ?? data.group.label ?? data.group.key}
          </GroupHeader>
        )
      );
    return cells.map((entry) => {
      const { x, y } = position(entry.index);
      const isDragged = dragged?.key === entry.key;
      const shift = offsetOf(entry.index);
      const style: MetroStyle = {
        insetInlineStart: x,
        insetBlockStart: y,
        inlineSize: cellWidth,
        blockSize: cellHeight,
      };
      return (
        <CollectionItem
          key={entry.key}
          view={view}
          entry={entry}
          axis="horizontal"
          platform="desktop"
          className="metro-grid-view-item"
          href={getItemHref?.(entry.item, entry.key)}
          selectable={selectionMode !== "none"}
          reorderable={canReorder}
          count={flat.entries.length}
          style={style}
          shift={isDragged ? `${dragged.x}px ${dragged.y}px` : shift ? `${shift.x}px ${shift.y}px` : undefined}
          chrome={<SelectionCorner />}
          groupAnchor={grouped ? data.group.key : undefined}
        >
          {renderItem(entry.item, {
            index: entry.index,
            selected: view.selected.has(entry.key),
            focused: view.focusKey === entry.key,
            dragging: isDragged,
          })}
        </CollectionItem>
      );
    });
  };

  return (
    <div
      ref={attachRoot}
      {...props}
      className={classes("metro-grid-view", pageInset && "metro-grid-view--page-inset", className)}
      data-platform="desktop"
      data-selection-mode={selectionMode}
      data-dragging={dragged ? true : undefined}
    >
      <div ref={viewportRef} className="metro-grid-view-viewport" data-metro-pan="">
        <div
          className="metro-grid-view-canvas"
          style={{ inlineSize: measured ? virtualizer.getTotalSize() : undefined }}
        >
          {/* Headers sit beside the listbox (they may be buttons, which a listbox cannot contain). */}
          {measured &&
            grouped &&
            Array.from(visibleGroups, ([group, columns]) => renderGroup(group, columns, "header"))}
          <div
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- native options cannot render virtualized rich items
            role="listbox"
            tabIndex={-1}
            aria-orientation="horizontal"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            aria-multiselectable={view.multiselectable || undefined}
            className="metro-grid-view-listbox"
            onFocusCapture={() => setHeaderKey(null)}
            onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
              onKeyDown?.(event);
              if (event.defaultPrevented) return;
              // Up from the first row of a group reaches its interactive header.
              const entry = flat.entries[view.focusIndex];
              if (
                event.key === "ArrowUp" &&
                !(event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) &&
                onGroupHeaderClick &&
                entry &&
                layout.cells[entry.index]?.lane === 0 &&
                event.target instanceof HTMLElement &&
                event.target.dataset["metroFocus"] === entry.key &&
                focusHeader(entry.group)
              ) {
                event.preventDefault();
                return;
              }
              view.onKeyDown(event);
            }}
          >
            {measured &&
              Array.from(visibleGroups, ([group, columns]) => {
                if (layout.groups[group]?.count === 0) return null;
                return grouped ? (
                  <div
                    key={flat.groups[group]?.group.key ?? group}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- groups of options inside a listbox
                    role="group"
                    data-metro-anchor={flat.groups[group]?.group.key}
                    aria-label={flat.groups[group]?.group.label ?? flat.groups[group]?.group.key}
                    className="metro-grid-view-group"
                  >
                    {renderGroup(group, columns, "items")}
                  </div>
                ) : (
                  <div key="items" role="none" className="metro-grid-view-group">
                    {renderGroup(group, columns, "items")}
                  </div>
                );
              })}
          </div>
        </div>
      </div>
      {first && (cellWidthProp === undefined || cellHeightProp === undefined) && (
        // The first item, measured off-screen, sizes every cell if you leave out the cell size.
        <div ref={probeRef} className="metro-collection-probe" aria-hidden="true" inert>
          <div className="metro-collection-item-body">
            {renderItem(first.item, { index: 0, selected: false, focused: false, dragging: false })}
          </div>
        </div>
      )}
      <Announcer message={view.announcement} />
    </div>
  );
}
