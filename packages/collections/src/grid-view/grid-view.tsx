import {
  Icon,
  classes,
  mergeRefs,
  useControllableState,
  useMetroDirection,
  useMetroPlatform,
  useSize,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement, ReactNode } from "react";
import { Announcer, SelectionCheck, SelectionCorner } from "../shared/parts.js";
import { CollectionItem } from "../shared/collection-item.js";
import { useCssLengths, useLoadMore } from "../shared/hooks.js";
import { defaultMessages, flatten } from "../shared/types.js";
import type { ItemGroup, ListViewCommonProps } from "../shared/types.js";
import { useItemsView } from "../shared/use-items-view.js";
import { ListCollection } from "../list-view/list-collection.js";
import { fitLanes, layoutGrid, slotIndex } from "./layout.js";

const cssLengths = ["--metro-grid-view-gap", "--metro-grid-view-group-gap", "--metro-grid-view-header"] as const;
const emptyGroupWidth = 160;

export interface GridViewProps<T> extends ListViewCommonProps<T> {
  /** Cell width in CSS px. The default is the measured width of the first item. */
  cellWidth?: number | undefined;
  /** Cell height in CSS px. The default is the measured height of the first item. */
  cellHeight?: number | undefined;
  /** Largest number of rows; otherwise as many rows as fit the height. */
  maxRows?: number | undefined;
  /** Makes group headers interactive (for example, to open the full section); they show a chevron. */
  onGroupHeaderClick?: ((group: ItemGroup<T>) => void) | undefined;
}

type GridLayoutProps<T> = Omit<GridViewProps<T>, "defaultSelectedKeys">;

/**
 * The grid pans sideways. Fill columns from top to bottom, then move to the next column. Groups sit side by side
 * under headers that can open their sections. The mouse wheel pans sideways. Selection and item click work as in
 * ListView. A vertical Cross-slide selects across the pan axis. Drag or use Alt+arrow keys to move items. Arrow
 * keys move in two directions. Items and group headers have `data-metro-anchor` so this can be either view in
 * Semantic Zoom. Render only columns near the view.
 */
export function GridView<T>({
  selectedKeys: selection,
  defaultSelectedKeys,
  onSelectionChange,
  ...props
}: GridViewProps<T>): ReactElement {
  const platform = useMetroPlatform();
  const [selectedKeys, setSelectedKeys] = useControllableState<readonly string[]>({
    value: selection,
    defaultValue: defaultSelectedKeys ?? [],
    onChange: onSelectionChange,
  });
  const View = platform === "phone" ? PhoneGridView : DesktopGridView;
  return <View {...props} selectedKeys={selectedKeys} onSelectionChange={setSelectedKeys} />;
}

/**
 * Phone GridView: the grid scrolls vertically and fills rows along the inline axis, with groups stacked under
 * sticky headers; selection, reorder and keyboard behave as on desktop.
 */
function PhoneGridView<T>({
  cellWidth,
  cellHeight,
  maxRows: _maxRows,
  onGroupHeaderClick,
  renderGroupHeader,
  className,
  ...props
}: GridLayoutProps<T>): ReactElement {
  return (
    <ListCollection<T>
      {...props}
      className={classes("metro-grid-view--phone", className)}
      rootClassName="metro-list-view"
      layout="grid"
      cellSize={{ width: cellWidth, height: cellHeight }}
      cellUnit="css"
      renderHeader={(group, _index, sticky) => (
        <GroupHeader group={group} tabbable={!sticky} sticky={sticky} onClick={onGroupHeaderClick}>
          {renderGroupHeader?.(group) ?? group.label ?? group.key}
        </GroupHeader>
      )}
    />
  );
}

function DesktopGridView<T>({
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
  reorderable = false,
  onReorder,
  hasMoreItems = false,
  onLoadMoreItems,
  loadMoreThreshold = 0,
  messages,
  cellWidth: cellWidthProp,
  cellHeight: cellHeightProp,
  maxRows,
  onGroupHeaderClick,
  ref,
  className,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: GridLayoutProps<T>): ReactElement {
  const platform = useMetroPlatform();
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
  }, [virtualizer, columnSizes]);

  const position = (index: number): { x: number; y: number } => {
    const cell = layout.cells[index];
    if (!cell) return { x: 0, y: 0 };
    return { x: columnStarts[cell.line] ?? 0, y: headerSize + cell.lane * (cellHeight + gap) };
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
    itemClickEnabled: onItemClick !== undefined,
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
      const along = (rtl ? bounds.right - x : x - bounds.left) + Math.abs(element.scrollLeft);
      let column = 0;
      while (column < columnStarts.length - 1 && along >= (columnStarts[column + 1] ?? Number.POSITIVE_INFINITY))
        column += 1;
      const row = Math.floor((y - bounds.top - headerSize) / (cellHeight + gap));
      return slotIndex(layout, 0, column, Math.max(0, Math.min(rows - 1, row)), rows);
    },
  });
  pinned.current = { focus: view.focusIndex, drag: view.drag?.from ?? -1 };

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
    visibleGroups.set(group, [...(visibleGroups.get(group) ?? []), column.index]);
  }
  const tabGroup = activeHeader >= 0 ? activeHeader : (flat.entries[view.focusIndex]?.group ?? 0);
  const phoneCheck = platform === "phone" && (selectionMode === "multiple" || selectionMode === "extended");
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
    const start = columnStarts[geometry.startColumn] ?? (columnStarts.at(-1) ?? 0) + (columnSizes.at(-1) ?? 0);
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
          platform={platform}
          className="metro-grid-view-item"
          selectable={selectionMode !== "none"}
          reorderable={canReorder}
          count={flat.entries.length}
          style={style}
          shift={isDragged ? `${dragged.x}px ${dragged.y}px` : shift ? `${shift.x}px ${shift.y}px` : undefined}
          phoneSelecting={phoneCheck ? true : undefined}
          chrome={platform === "phone" ? phoneCheck ? <SelectionCheck /> : null : <SelectionCorner />}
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
      className={classes("metro-grid-view", className)}
      data-platform={platform}
      data-selection-mode={selectionMode}
      data-selecting={phoneCheck || undefined}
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
            aria-busy={hasMoreItems || undefined}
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

interface GroupHeaderProps<T> {
  group: ItemGroup<T>;
  style?: MetroStyle | undefined;
  tabbable: boolean;
  /** The pinned copy of a header (hidden from assistive technology). */
  sticky?: boolean | undefined;
  onClick?: ((group: ItemGroup<T>) => void) | undefined;
  onFocus?: (() => void) | undefined;
  onNavigate?: ((direction: "next" | "previous" | "items") => void) | undefined;
  children: ReactNode;
}

function GroupHeader<T>({
  group,
  style,
  tabbable,
  sticky = false,
  onClick,
  onFocus,
  onNavigate,
  children,
}: GroupHeaderProps<T>): ReactElement {
  const tilt = useTilt<HTMLButtonElement>({ disabled: !onClick });
  const rtl = useMetroDirection() === "rtl";
  if (!onClick)
    return (
      <div
        className="metro-grid-view-header"
        style={style}
        data-metro-anchor={sticky ? undefined : group.key}
        aria-hidden="true"
      >
        <span className="metro-grid-view-header-text">{children}</span>
      </div>
    );
  return (
    <button
      ref={tilt}
      type="button"
      className="metro-grid-view-header"
      style={style}
      data-group={sticky ? undefined : group.key}
      data-metro-anchor={sticky ? undefined : group.key}
      tabIndex={tabbable ? 0 : -1}
      onClick={() => onClick(group)}
      onFocus={onFocus}
      onKeyDown={(event) => {
        if (!onNavigate) return;
        const next = rtl ? "ArrowLeft" : "ArrowRight";
        const previous = rtl ? "ArrowRight" : "ArrowLeft";
        if (event.key === next || event.key === previous || event.key === "ArrowDown") {
          event.preventDefault();
          event.stopPropagation();
          onNavigate(event.key === "ArrowDown" ? "items" : event.key === next ? "next" : "previous");
        }
      }}
    >
      <span className="metro-grid-view-header-text">{children}</span>
      <Icon name="next" />
    </button>
  );
}
