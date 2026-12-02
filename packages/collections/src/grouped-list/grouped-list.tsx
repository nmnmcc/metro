import { mergeRefs } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import { useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ListCollection } from "../list-view/list-collection.js";
import type { ListCollectionProps, ListController } from "../list-view/list-collection.js";
import type { ItemGroup } from "../shared/types.js";
import { JumpList } from "./jump-list.js";

export interface GroupedListMessages {
  /** Name that assistive technology reads for the jump list. */
  jumpList: string;
  /** Accessible name of a group header that opens the jump list. */
  header: (label: string) => string;
  /** Close command in the jump list. The default is "Close jump list". */
  dismissJumpList?: string | undefined;
}

export interface GroupedListProps<T> extends Omit<
  ListCollectionProps<T>,
  "items" | "groups" | "reorderable" | "onReorder" | "selectionEntry" | "selecting" | "defaultSelecting"
> {
  groups: readonly ItemGroup<T>[];
  /** `list` (default): one item per row. `grid`: rows of fixed cells, for example, photos. */
  layout?: "list" | "grid" | undefined;
  /** Cell width in platform px for the grid layout (scaled on phone). The default is the first item's width. */
  cellWidth?: number | undefined;
  /** Cell height in platform px for the grid layout. The default is the first item's height. */
  cellHeight?: number | undefined;
  /** Tapping a group header opens the full-screen jump list of groups (default `true`). */
  jumpList?: boolean | undefined;
  /**
   * Jump list arrangement: `grid` of square letter tiles, or `list` of full-width bars for longer names. The
   * default is `grid` when every group label is at most two characters.
   */
  jumpListLayout?: "grid" | "list" | undefined;
  /** Content of a jump list tile. The default is the group label. */
  renderJumpListItem?: ((group: ItemGroup<T>, empty: boolean) => ReactNode) | undefined;
  /** Strings for the jump list and its headers. */
  groupMessages?: Partial<GroupedListMessages> | undefined;
}

const defaultGroupMessages: GroupedListMessages = {
  jumpList: "Jump to a group",
  header: (label) => `${label}, show all groups`,
  dismissJumpList: "Close jump list",
};

function restoreHeaderFocus(root: HTMLElement | null, opener: HTMLElement): void {
  if (!root) return;
  const viewport = root.querySelector(".metro-grouped-list-viewport")?.getBoundingClientRect();
  const visible = (header: HTMLElement): boolean => {
    if (!header.isConnected || !viewport) return false;
    const bounds = header.getBoundingClientRect();
    return bounds.bottom > viewport.top && bounds.top < viewport.bottom;
  };
  const target = visible(opener)
    ? opener
    : (Array.from(root.querySelectorAll<HTMLElement>(".metro-grouped-list-header button")).find(visible) ??
      root.querySelector<HTMLElement>(".metro-grouped-list-listbox"));
  target?.focus({ preventScroll: true });
}

/**
 * This list shows groups in a list or grid and renders only items near the view. The current group’s header stays
 * at the top. Tap a header to open a full-screen jump list. The letters appear as accent tiles. Empty groups are
 * dimmed and unavailable. The jump list turns in and out. Choosing a group closes the list and brings that group
 * to the top.
 */
export function GroupedList<T>({
  groups,
  layout = "list",
  cellWidth,
  cellHeight,
  jumpList = true,
  jumpListLayout,
  renderJumpListItem,
  groupMessages,
  renderGroupHeader,
  selectionMode = "none",
  ref,
  ...props
}: GroupedListProps<T>): ReactElement {
  const strings = { ...defaultGroupMessages, ...groupMessages };
  const root = useRef<HTMLDivElement | null>(null);
  const attachRoot = useMemo(() => mergeRefs(root, ref), [ref]);
  const controller = useRef<ListController | null>(null);
  const [open, setOpen] = useState<{ key: string; opener: HTMLElement } | null>(null);
  const arrangement =
    jumpListLayout ?? (groups.every((group) => Array.from(group.label ?? group.key).length <= 2) ? "grid" : "list");

  return (
    <>
      <ListCollection<T>
        {...props}
        ref={attachRoot}
        data-header-layout={arrangement}
        groups={groups}
        selectionMode={selectionMode}
        rootClassName="metro-grouped-list"
        layout={layout}
        cellSize={{ width: cellWidth, height: cellHeight }}
        cellUnit="logical"
        controller={controller}
        renderHeader={(group) => (
          <GroupHeader
            group={group}
            interactive={jumpList}
            label={strings.header(group.label ?? group.key)}
            onOpen={(opener) => setOpen({ key: group.key, opener })}
          >
            {renderGroupHeader?.(group) ?? group.label ?? group.key}
          </GroupHeader>
        )}
      />
      {open && (
        <JumpList
          groups={groups}
          current={open.key}
          layout={arrangement}
          label={strings.jumpList}
          dismissLabel={strings.dismissJumpList ?? "Close jump list"}
          renderItem={renderJumpListItem}
          onClose={(key) => {
            setOpen(null);
            if (key !== null && groups.some((group) => group.key === key && group.items.length > 0)) {
              controller.current?.showGroup(key);
              return;
            }
            restoreHeaderFocus(root.current, open.opener);
          }}
        />
      )}
    </>
  );
}

interface GroupHeaderProps<T> {
  group: ItemGroup<T>;
  interactive: boolean;
  label: string;
  onOpen: (opener: HTMLElement) => void;
  children: ReactNode;
}

/** Phone group header: the group's key in an accent square (it stretches for longer names). */
function GroupHeader<T>({ group, interactive, label, onOpen, children }: GroupHeaderProps<T>): ReactElement {
  const tilt = useTilt<HTMLButtonElement>({ disabled: !interactive });
  if (!interactive)
    return (
      <div className="metro-grouped-list-tile" aria-hidden="true">
        {children}
      </div>
    );
  return (
    <button
      ref={tilt}
      type="button"
      className="metro-grouped-list-tile"
      aria-label={label}
      aria-haspopup="dialog"
      data-group={group.key}
      onClick={(event) => onOpen(event.currentTarget)}
    >
      {children}
    </button>
  );
}
