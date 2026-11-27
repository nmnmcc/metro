import { useTilt } from "@nmnmcc/metro-motion";
import { useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { ListCollection } from "../list-view/list-collection.js";
import type { ListCollectionProps, ListController } from "../list-view/list-collection.js";
import type { ItemGroup } from "../shared/types.js";
import { JumpList } from "./jump-list.js";

export interface GroupedListMessages {
  /** Accessible name of the jump list. */
  jumpList: string;
  /** Accessible name of a group header that opens the jump list. */
  header: (label: string) => string;
  /** Close command in the jump list. */
  dismissJumpList?: string | undefined;
}

export interface GroupedListProps<T> extends Omit<
  ListCollectionProps<T>,
  "items" | "groups" | "reorderable" | "onReorder" | "selectionEntry" | "selecting" | "defaultSelecting"
> {
  groups: readonly ItemGroup<T>[];
  /** `list` (default): one item per row. `grid`: rows of fixed cells, e.g. photos. */
  layout?: "list" | "grid" | undefined;
  /** Cell width in platform px for the grid layout (scaled on phone). Defaults to the first item's width. */
  cellWidth?: number | undefined;
  /** Cell height in platform px for the grid layout. Defaults to the first item's height. */
  cellHeight?: number | undefined;
  /** Tapping a group header opens the full-screen jump list of groups (default `true`). */
  jumpList?: boolean | undefined;
  /**
   * Jump list arrangement: `grid` of square letter tiles, or `list` of full-width bars for longer names.
   * Defaults to `grid` when every group label is at most two characters.
   */
  jumpListLayout?: "grid" | "list" | undefined;
  /** Content of a jump list tile. Defaults to the group label. */
  renderJumpListItem?: ((group: ItemGroup<T>, empty: boolean) => ReactNode) | undefined;
  /** Strings for the jump list and its headers. */
  groupMessages?: Partial<GroupedListMessages> | undefined;
}

const defaultGroupMessages: GroupedListMessages = {
  jumpList: "Jump to a group",
  header: (label) => `${label}, show all groups`,
};

/**
 * Metro GroupedList: a long, virtualized list of grouped items (list or grid layout) whose current group header
 * stays pinned at the top. Tapping any group header opens the jump list, a full-screen overlay of every group
 * (letters as accent tiles; empty groups dimmed and unavailable) that turns in and out with the turnstile
 * motion; choosing a group closes it and brings that group to the top.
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
  ...props
}: GroupedListProps<T>): ReactElement {
  const strings = { ...defaultGroupMessages, ...groupMessages };
  const controller = useRef<ListController | null>(null);
  const [open, setOpen] = useState<{ key: string; opener: HTMLElement | null } | null>(null);
  const arrangement =
    jumpListLayout ?? (groups.every((group) => Array.from(group.label ?? group.key).length <= 2) ? "grid" : "list");

  return (
    <>
      <ListCollection<T>
        {...props}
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
            const opener = open.opener;
            setOpen(null);
            if (key !== null) controller.current?.showGroup(key);
            else opener?.focus({ preventScroll: true });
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
