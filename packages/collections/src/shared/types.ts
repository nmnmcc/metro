import type { ComponentPropsWithRef, ReactNode } from "react";
import type { SelectionMode } from "./selection.js";

/** A group of items, shown as a section with a header. */
export interface ItemGroup<T> {
  /** Stable group key. Also its SemanticZoom anchor (`data-metro-anchor`). */
  readonly key: string;
  /** Header text; also used by the jump list and for the group's accessible name. Defaults to `key`. */
  readonly label?: string;
  readonly items: readonly T[];
}

/** State passed to item templates. */
export interface ItemState {
  /** Index in display order across all groups. */
  readonly index: number;
  readonly selected: boolean;
  /** Keyboard focus is on this item. */
  readonly focused: boolean;
  /** The item is being dragged to a new position. */
  readonly dragging: boolean;
}

export type RenderItem<T> = (item: T, state: ItemState) => ReactNode;
export type RenderGroupHeader<T> = (group: ItemGroup<T>) => ReactNode;

/** Localizable strings announced or exposed by collection controls. */
export interface CollectionMessages {
  /** Announced after a reorder: "<label> moved to position <n> of <count>". */
  moved: (label: string, position: number, count: number) => string;
  /** Announced when a drag starts. */
  grabbed: (label: string) => string;
  /** Announced when a drag is canceled. */
  canceled: (label: string) => string;
}

export const defaultMessages: CollectionMessages = {
  moved: (label, position, count) => `${label} moved to position ${position} of ${count}.`,
  grabbed: (label) => `${label} grabbed. Use the arrow keys with Alt to move it, or drop it on a new position.`,
  canceled: (label) => `${label} returned to its position.`,
};

/** One entry in display order. */
export interface Entry<T> {
  readonly item: T;
  readonly key: string;
  readonly label: string;
  readonly index: number;
  readonly group: number;
}

export interface FlatGroup<T> {
  readonly group: ItemGroup<T>;
  readonly entries: readonly Entry<T>[];
}

/** Flattens items or groups into display order. */
export function flatten<T>(
  items: readonly T[] | undefined,
  groups: readonly ItemGroup<T>[] | undefined,
  getKey: (item: T) => string,
  getLabel: ((item: T) => string) | undefined,
  hideEmptyGroups = false,
): { entries: Entry<T>[]; groups: FlatGroup<T>[] } {
  const source: readonly ItemGroup<T>[] = groups ?? [{ key: "", items: items ?? [] }];
  const entries: Entry<T>[] = [];
  const flat: FlatGroup<T>[] = [];
  for (const group of source) {
    if (hideEmptyGroups && group.items.length === 0) continue;
    const groupIndex = flat.length;
    const own = group.items.map((item) => {
      const key = getKey(item);
      const entry: Entry<T> = { item, key, label: getLabel?.(item) ?? key, index: entries.length, group: groupIndex };
      entries.push(entry);
      return entry;
    });
    flat.push({ group, entries: own });
  }
  return { entries, groups: flat };
}

/** Detail of a completed reorder. `items` is the new order. */
export interface ReorderDetail<T> {
  readonly item: T;
  readonly key: string;
  readonly from: number;
  readonly to: number;
  readonly items: T[];
}

/** Props shared by ListView and GridView. */
export interface ListViewCommonProps<T> extends Omit<ComponentPropsWithRef<"div">, "children" | "onSelect"> {
  /** Items in display order. Ignored when `groups` is given. */
  items?: readonly T[] | undefined;
  /** Grouped items (sections with headers). Reordering is not available for grouped data, as on Metro desktop. */
  groups?: readonly ItemGroup<T>[] | undefined;
  /** Stable key of an item (selection, focus, motion and SemanticZoom anchor). */
  getKey: (item: T) => string;
  /** Text of an item for type-ahead and announcements. Defaults to the key. */
  getLabel?: ((item: T) => string) | undefined;
  /** Item template. */
  renderItem: RenderItem<T>;
  /** Group header template. Defaults to the group label. */
  renderGroupHeader?: RenderGroupHeader<T> | undefined;
  /** `none`, `single` (default), `multiple` or `extended`. */
  selectionMode?: SelectionMode | undefined;
  selectedKeys?: readonly string[] | undefined;
  defaultSelectedKeys?: readonly string[] | undefined;
  onSelectionChange?: ((keys: readonly string[]) => void) | undefined;
  /**
   * Item click. When given, a tap, click or Enter opens the item instead of selecting it; selection then uses
   * cross-slide, right-click, Ctrl+click or Space, so opening and selecting stay distinct (METRO.md §6.1).
   */
  onItemClick?: ((item: T, key: string) => void) | undefined;
  /** Lets users move items: drag (mouse, cross-slide on desktop touch, press-and-hold on phone) or Alt+arrow keys. */
  reorderable?: boolean | undefined;
  /** Called with the new order after a reorder. Update `items` synchronously so the move animates. */
  onReorder?: ((detail: ReorderDetail<T>) => void) | undefined;
  /** Incremental loading: more items exist after the last one. */
  hasMoreItems?: boolean | undefined;
  /** Requests the next batch when the user nears the end. */
  onLoadMoreItems?: (() => void) | undefined;
  /** How many viewports before the end to request more items. Defaults to 0 (at the end). */
  loadMoreThreshold?: number | undefined;
  /** Strings for live announcements. */
  messages?: Partial<CollectionMessages> | undefined;
}
