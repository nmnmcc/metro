import { IconButton } from "@nmnmcc/metro-controls";
import {
  classes,
  mergeRefs,
  useControllableState,
  useEvent,
  useMetroPlatform,
  usePressAndHold,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { animateCollectionChange, cancelCollectionMotion } from "@nmnmcc/metro-motion";
import {
  Fragment,
  cloneElement,
  isValidElement,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AriaAttributes,
  ComponentPropsWithRef,
  DOMAttributes,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
} from "react";

import type { TileSize } from "../content/tile-content.js";
import {
  layoutTiles,
  moveTile,
  moveTileIntoGroup,
  moveTileToNewGroup,
  nearestInDirection,
  normalizeStartTracks,
  updateTile,
} from "./layout.js";
import type { GridDirection, StartDropTarget, StartGroup } from "./layout.js";
import { pruneKeys, toggleKey } from "./selection.js";
import { NewGroupGap, SelectionMark, StartCell } from "./start-cell.js";
import { useTileDrag } from "./use-tile-drag.js";
import { useTileSlide } from "./use-tile-slide.js";

/** A tile on Start. */
export interface StartTile {
  readonly id: string;
  /** Accessible name used by the rearrange controls. */
  readonly name: string;
  readonly size: TileSize;
}

export interface StartScreenLabels {
  title: string;
  /** Instructions announced with each tile. */
  hint: string;
  rearrangeHint: string;
  unpin: (name: string) => string;
  resize: (name: string) => string;
  picked: (name: string) => string;
  dropped: (name: string) => string;
  canceled?: (name: string) => string;
  groupName: string;
  /** Instructions announced with each tile when `selectionMode` is `multiple`. */
  selectionHint?: string;
  /** Description of a selected tile. */
  selected?: string;
  /** Announced when the selection changes. */
  selectedCount?: (count: number) => string;
  /** Announced when a dragged tile starts a new group, and when a tile moved by keyboard is dropped in one. */
  newGroup?: (name: string) => string;
  /** Announced when a tile moved by keyboard steps past the end of its group, where dropping it starts a new group. */
  newGroupPreview?: (name: string) => string;
}

const defaultLabels = {
  title: "Start",
  hint: "Arrow keys move between tiles. Press and hold, or open the context menu, to rearrange.",
  rearrangeHint:
    "Rearranging. Space picks up or drops the tile, arrow keys move it, and moving it past the end of a group starts a new group. Delete unpins it, Escape finishes.",
  unpin: (name) => `Unpin ${name}`,
  resize: (name) => `Resize ${name}`,
  picked: (name) => `${name} picked up`,
  dropped: (name) => `${name} dropped`,
  canceled: (name) => `${name} returned to its position`,
  groupName: "Group name",
  selectionHint: "Arrow keys move between tiles. Space, Ctrl+click or the context menu selects a tile, Enter opens it.",
  selected: "Selected",
  selectedCount: (count) => (count === 0 ? "Selection cleared" : `${count} selected`),
  newGroup: (name) => `${name} moved to a new group`,
  newGroupPreview: (name) => `${name} in a new group`,
} satisfies Required<StartScreenLabels>;

export interface TileRenderState {
  readonly rearranging: boolean;
  /**
   * With `selectionMode="multiple"`, whether the tile is in `selectedKeys`. Otherwise, whether it is the tile picked
   * for rearranging (its unpin and resize controls show).
   */
  readonly selected: boolean;
}

export interface StartScreenProps<T extends StartTile> extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "title" | "defaultValue"
> {
  /** Tile groups (controlled). The phone shows every group's tiles in one grid. */
  groups?: readonly StartGroup<T>[];
  defaultGroups?: readonly StartGroup<T>[];
  onGroupsChange?: (groups: readonly StartGroup<T>[]) => void;
  /**
   * Draws a tile: return a `LiveTile` (or any focusable element) sized `tile.size`. Start adds roving `tabIndex`
   * and keyboard handling to it.
   */
  renderTile: (tile: T, state: TileRenderState) => ReactElement;
  /** Desktop: rows of medium tiles per group column band. Default 4. */
  rows?: number;
  /** Phone: columns of medium tiles. Default 3. */
  columns?: 2 | 3;
  /** Allow rearranging (press and hold, the context menu, or `rearranging`). */
  rearrangeable?: boolean;
  rearranging?: boolean;
  defaultRearranging?: boolean;
  onRearrangingChange?: (rearranging: boolean) => void;
  /** Sizes a tile can cycle through with the resize control. Default: small, medium, wide (and large on the desktop). */
  sizesFor?: (tile: T) => readonly TileSize[];
  /** Runs after a tile is unpinned while rearranging. */
  onUnpin?: (tile: T) => void;
  /** Desktop: lets the user name groups while rearranging. */
  onGroupNameChange?: (groupId: string, name: string) => void;
  /**
   * `multiple` lets users select several tiles, as on Start: right-click, Ctrl+click or Space toggles a tile, and so
   * does a touch slide across the pan direction (down on the desktop, sideways on the phone). Selected tiles show
   * a frame and a check. While rearranging, a tap or Ctrl+Space toggles a tile. Default `none`.
   */
  selectionMode?: "none" | "multiple";
  /** Keys (tile ids) of the selected tiles (controlled). Unpinned tiles drop out. */
  selectedKeys?: readonly string[];
  defaultSelectedKeys?: readonly string[];
  onSelectionChange?: (keys: readonly string[]) => void;
  /**
   * Lets users drag tiles without rearranging first: press a tile with the mouse or pen and move it 2.7 mm, or slide
   * it 11 mm across the pan direction with a finger. A click without movement still opens the tile. While a tile is
   * dragged, gaps between and after the groups start a new group (desktop).
   */
  reorderable?: boolean;
  labels?: Partial<StartScreenLabels>;
}

const keys: Readonly<Record<string, GridDirection>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};
const emptyGroups: readonly StartGroup<never>[] = [];
const emptyKeys: readonly string[] = [];
const swallow = (event: MouseEvent): void => {
  event.preventDefault();
  event.stopPropagation();
};
const groupOf = (groups: readonly StartGroup<StartTile>[], id: string): number =>
  groups.findIndex((group) => group.tiles.some((tile) => tile.id === id));
const dropTarget = (target: StartDropTarget | undefined): { tile?: string; newGroup?: number } => target ?? {};
const findTile = (surface: HTMLElement | null, id: string | undefined): HTMLElement | null =>
  id === undefined ? null : (surface?.querySelector<HTMLElement>(`[data-start-tile="${CSS.escape(id)}"]`) ?? null);
type TileElementProps = AriaAttributes & DOMAttributes<HTMLElement> & { tabIndex?: number; "data-start-tile"?: string };

/**
 * Start: the launch surface of pinned tiles. Desktop: named groups of tiles that pan horizontally, each group
 * filling columns two medium tiles wide, `rows` deep (small 70, medium 150, wide 310 × 150, large 310 × 310, 10 px
 * apart, 80 px between groups). Phone: one vertical grid of small, medium and wide tiles in `columns` medium
 * columns (2 columns: medium 210 × 210, 12 px apart). Arrow keys move focus between tiles by position (across
 * groups), Home and End jump to the ends. Rearranging (press and hold, the context menu, or `rearranging`) lifts
 * the tiles: drag a tile, or pick it up with Space and move it with the arrow keys; unpin and resize controls
 * appear on the selected tile; tiles slide to their new places. On the desktop, a picked-up tile moved sideways past
 * the end of its group stops in a new group of its own; the next step joins the neighboring group.
 */
export function StartScreen<T extends StartTile>({
  groups: groupsProp,
  defaultGroups = emptyGroups,
  onGroupsChange,
  renderTile,
  rows = 4,
  columns = 3,
  rearrangeable = false,
  rearranging: rearrangingProp,
  defaultRearranging = false,
  onRearrangingChange,
  sizesFor,
  onUnpin,
  onGroupNameChange,
  selectionMode = "none",
  selectedKeys: selectedKeysProp,
  defaultSelectedKeys = emptyKeys,
  onSelectionChange,
  reorderable = false,
  labels: labelOverrides,
  className,
  style,
  ref,
  onKeyDown: onScreenKeyDown,
  onDragStart: onScreenDragStart,
  ...props
}: StartScreenProps<T>): ReactElement {
  const formFactor = useMetroPlatform();
  const labels = { ...defaultLabels, ...labelOverrides };
  const [groups, setGroups] = useControllableState<readonly StartGroup<T>[]>({
    value: groupsProp,
    defaultValue: defaultGroups,
    onChange: onGroupsChange,
  });
  const [rearranging, setRearranging] = useControllableState({
    value: rearrangingProp,
    defaultValue: defaultRearranging,
    onChange: onRearrangingChange,
  });
  const [rawSelectedKeys, setSelectedKeys] = useControllableState<readonly string[]>({
    value: selectedKeysProp,
    defaultValue: defaultSelectedKeys,
    onChange: onSelectionChange,
  });
  const multiple = selectionMode === "multiple";
  const [active, setActive] = useState<string>();
  const [move, setMove] = useState<{ id: string; base: readonly StartGroup<T>[]; preview: readonly StartGroup<T>[] }>();
  const [announcement, setAnnouncement] = useState("");
  const [focusRequest, setFocusRequest] = useState<{ id: string | undefined; fallback?: string | undefined }>();
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMemo(() => mergeRefs(root, ref), [ref]);
  const layoutAnchor = useRef<{ id: string; focused: boolean; platform: typeof formFactor } | undefined>(undefined);
  const groupsRef = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      // The desktop groups and the phone grid remount when the pan axis changes.
      return () => {
        const focused = element.ownerDocument.activeElement?.closest<HTMLElement>("[data-start-cell]");
        const focusedId = focused && element.contains(focused) ? focused.dataset["startCell"] : undefined;
        if (focusedId !== undefined) {
          layoutAnchor.current = { id: focusedId, focused: true, platform: formFactor };
          return;
        }
        const bounds = element.getBoundingClientRect();
        const visible = Array.from(element.querySelectorAll<HTMLElement>("[data-start-cell]")).find((cell) => {
          const box = cell.getBoundingClientRect();
          return (
            box.right > bounds.left && box.left < bounds.right && box.bottom > bounds.top && box.top < bounds.bottom
          );
        });
        const visibleId = visible?.dataset["startCell"];
        layoutAnchor.current =
          visibleId === undefined ? undefined : { id: visibleId, focused: false, platform: formFactor };
      };
    },
    [formFactor],
  );
  const hintId = useId();
  const selectedId = useId();
  useLayoutEffect(() => {
    const element = root.current;
    return () => {
      if (element) cancelCollectionMotion(element);
    };
  }, []);

  const draft = rearranging && move?.base === groups ? move : undefined;
  if (move && !draft) setMove(undefined);
  const displayedGroups = draft?.preview ?? groups;
  const allTiles = useMemo(() => displayedGroups.flatMap((group) => group.tiles), [displayedGroups]);
  const activeId = allTiles.some((tile) => tile.id === active) ? active : allTiles[0]?.id;
  const selected = rearranging ? (draft?.id ?? activeId) : undefined;
  const pinned = useMemo(() => new Set(groups.flatMap((group) => group.tiles.map((tile) => tile.id))), [groups]);
  const selectedKeys = useMemo(
    () => (multiple ? pruneKeys(rawSelectedKeys, pinned) : emptyKeys),
    [multiple, rawSelectedKeys, pinned],
  );
  useLayoutEffect(() => {
    if (multiple && selectedKeysProp === undefined && selectedKeys !== rawSelectedKeys) setSelectedKeys(selectedKeys);
  }, [multiple, rawSelectedKeys, selectedKeys, selectedKeysProp, setSelectedKeys]);
  const toggleSelected = useEvent((tile: T) => {
    const next = toggleKey(selectedKeys, tile.id);
    setSelectedKeys(next);
    setAnnouncement(labels.selectedCount(next.length));
  });

  const change = useEvent((next: readonly StartGroup<T>[]) => {
    animateCollectionChange(root.current, () => setGroups(next));
  });
  useLayoutEffect(() => {
    if (!focusRequest) return;
    const surface = root.current;
    (findTile(surface, focusRequest.id) ?? findTile(surface, focusRequest.fallback) ?? surface)?.focus();
  }, [focusRequest]);

  useLayoutEffect(() => {
    const anchor = layoutAnchor.current;
    layoutAnchor.current = undefined;
    if (!anchor || anchor.platform === formFactor) return;
    const target = findTile(root.current, anchor.id);
    if (!target) return;
    if (anchor.focused) {
      if (target.ownerDocument.activeElement !== target.ownerDocument.body) return;
      target.focus({ preventScroll: true });
    }
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [formFactor]);

  const focusTile = useEvent((id: string | undefined) => {
    if (id === undefined) return;
    setActive(id);
    findTile(root.current, id)?.focus();
  });
  const enterRearrange = (id?: string): void => {
    if (!rearrangeable) return;
    focusTile(id);
    setRearranging(true);
  };
  const exitRearrange = (): void => {
    setMove(undefined);
    setRearranging(false);
    setFocusRequest({ id: activeId });
  };
  const sizesOf = (tile: T): readonly TileSize[] =>
    sizesFor?.(tile) ?? (formFactor === "phone" ? ["small", "medium", "wide"] : ["small", "medium", "wide", "large"]);
  const resize = (tile: T): void => {
    const sizes = sizesOf(tile);
    const next = sizes[(sizes.indexOf(tile.size) + 1) % sizes.length] ?? tile.size;
    change(updateTile(groups, tile.id, (entry) => ({ ...entry, size: next })));
  };
  const unpin = useEvent((tile: T) => {
    const committed = groups.flatMap((group) => group.tiles);
    const index = committed.findIndex((entry) => entry.id === tile.id);
    const neighbor = committed[index + 1] ?? committed[index - 1];
    animateCollectionChange(root.current, () => {
      setGroups(updateTile(groups, tile.id, () => null));
      setMove(undefined);
      setFocusRequest({ id: tile.id, fallback: neighbor?.id });
    });
    if (selectedKeys.includes(tile.id)) setSelectedKeys(selectedKeys.filter((key) => key !== tile.id));
    onUnpin?.(tile);
  });

  const neighbor = (id: string, direction: GridDirection): string | undefined => {
    const elements = [...(root.current?.querySelectorAll<HTMLElement>("[data-start-cell]") ?? [])];
    const boxes = elements.map((element) => {
      const rect = element.getBoundingClientRect();
      // Arrow keys follow the destination grid while tiles slide between cells.
      const translation = getComputedStyle(element).translate;
      const [x = 0, y = 0] = translation === "none" ? [] : translation.split(" ").map(Number.parseFloat);
      return { left: rect.left - x, top: rect.top - y, width: rect.width, height: rect.height };
    });
    const from = elements.findIndex((element) => element.dataset["startCell"] === id);
    const index = nearestInDirection(boxes, from, direction);
    return index === undefined ? undefined : elements[index]?.dataset["startCell"];
  };

  /**
   * Moves the picked-up tile one step. On the desktop, a tile leaving its group sideways stops first in the gap
   * beside the group, where it starts a new group (as the gaps do while dragging); the next step enters the
   * neighboring group at its near end.
   */
  const stepPicked = (picked: NonNullable<typeof draft>, tile: T, direction: GridDirection): void => {
    const { preview } = picked;
    const target = neighbor(tile.id, direction);
    const from = groupOf(preview, tile.id);
    const to = target === undefined ? -1 : groupOf(preview, target);
    let next = preview;
    let newGroup = false;
    if (formFactor === "desktop" && (direction === "left" || direction === "right") && to !== from) {
      const rtl = root.current ? getComputedStyle(root.current).direction === "rtl" : false;
      const forward = to >= 0 ? to > from : (direction === "right") !== rtl;
      next = moveTileToNewGroup(preview, tile.id, forward ? from + 1 : from, crypto.randomUUID());
      newGroup = next !== preview;
      if (!newGroup && to >= 0) next = moveTileIntoGroup(preview, tile.id, to, forward ? "start" : "end");
    } else if (target !== undefined) {
      next = moveTile(preview, tile.id, target);
    }
    if (next === preview) return;
    animateCollectionChange(root.current, () => {
      setMove({ ...picked, preview: next });
      setFocusRequest({ id: tile.id });
    });
    if (newGroup) setAnnouncement(labels.newGroupPreview(tile.name));
  };

  const onKeyDown = useEvent((event: KeyboardEvent<HTMLElement>, tile: T) => {
    const direction = keys[event.key];
    if (direction) {
      event.preventDefault();
      if (draft?.id === tile.id) {
        stepPicked(draft, tile, direction);
        return;
      }
      const target = neighbor(tile.id, direction);
      focusTile(target);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (!draft) focusTile(event.key === "Home" ? allTiles[0]?.id : allTiles.at(-1)?.id);
      return;
    }
    const menuKey = event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey);
    const space = event.key === " ";
    if (multiple && (rearranging ? space && event.ctrlKey : space || menuKey)) {
      event.preventDefault();
      if (!event.repeat) toggleSelected(tile);
      return;
    }
    if (!rearranging) {
      if (rearrangeable && menuKey) {
        event.preventDefault();
        enterRearrange(tile.id);
      }
      return;
    }
    if (space || event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      if (draft?.id === tile.id) {
        const group = draft.preview[groupOf(draft.preview, tile.id)];
        const started = group !== undefined && !draft.base.some((entry) => entry.id === group.id);
        animateCollectionChange(root.current, () => {
          setGroups(draft.preview);
          setMove(undefined);
          setFocusRequest({ id: tile.id });
        });
        setAnnouncement(started ? labels.newGroup(tile.name) : labels.dropped(tile.name));
      } else if (!draft) {
        setMove({ id: tile.id, base: groups, preview: groups });
        setAnnouncement(labels.picked(tile.name));
      }
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      unpin(tile);
    }
  });

  const dragEnabled = (rearranging || reorderable) && !draft;
  const { drag, startDrag } = useTileDrag(root, dragEnabled, (id, target) => {
    const tile = allTiles.find((candidate) => candidate.id === id);
    if (!tile) return;
    let message = labels.canceled(tile.name);
    if (target && "tile" in target) {
      const next = moveTile(groups, id, target.tile);
      if (next !== groups) {
        change(next);
        message = labels.dropped(tile.name);
      }
    } else if (target) {
      const next = moveTileToNewGroup(groups, id, target.newGroup, crypto.randomUUID());
      if (next !== groups) {
        change(next);
        message = labels.newGroup(tile.name);
      }
    }
    setAnnouncement(message);
    setFocusRequest({ id });
  });
  const slide = useTileSlide({
    axis: formFactor === "phone" ? "vertical" : "horizontal",
    selectable: multiple && !rearranging,
    draggable: reorderable && !rearranging && !draft,
    onSelect: (id) => {
      const tile = allTiles.find((candidate) => candidate.id === id);
      if (tile) toggleSelected(tile);
    },
    onDrag: startDrag,
  });

  // Press and hold enters rearranging (touch and pen; the mouse uses the context menu).
  const holdTarget = useRef<string | undefined>(undefined);
  const hold = usePressAndHold({
    onHold: () => enterRearrange(holdTarget.current),
    disabled: !rearrangeable || rearranging,
  });
  const onTilePointerDown = useEvent((event: PointerEvent<HTMLLIElement>, id: string) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-start-tile]")) return;
    const primary = event.isPrimary && event.button === 0;
    if (primary) {
      if (event.pointerType !== "mouse") holdTarget.current = id;
      hold.onPointerDown(event);
    }
    if (rearranging) {
      if (primary) startDrag(event, id);
      return;
    }
    slide.onPointerDown(event, id);
    if (reorderable && primary && event.pointerType !== "touch") startDrag(event, id);
  });

  const renderCell = (
    tile: T,
    placement: { column: number; row: number; columnSpan: number; rowSpan: number },
  ): ReactNode => {
    const isSelected = (drag?.id ?? selected) === tile.id;
    const checked = selectedKeys.includes(tile.id);
    const element = renderTile(tile, { rearranging, selected: multiple ? checked : isSelected });
    if (!isValidElement<TileElementProps>(element)) return null;
    const elementProps = element.props;
    const tileElement = cloneElement(element, {
      tabIndex: tile.id === activeId ? 0 : -1,
      "data-start-tile": tile.id,
      "aria-describedby": classes(elementProps["aria-describedby"], hintId, checked && selectedId),
      onFocus: (event) => {
        setActive(tile.id);
        elementProps.onFocus?.(event);
      },
      onKeyDown: (event) => {
        elementProps.onKeyDown?.(event);
        if (!event.defaultPrevented) onKeyDown(event, tile);
      },
      onClickCapture: (event) => {
        if (rearranging) {
          // While rearranging, a tap selects instead of launching.
          swallow(event);
          if (draft) return;
          focusTile(tile.id);
          if (multiple) toggleSelected(tile);
          return;
        }
        if (multiple && (event.ctrlKey || event.metaKey)) {
          swallow(event);
          focusTile(tile.id);
          toggleSelected(tile);
          return;
        }
        elementProps.onClickCapture?.(event);
      },
      onContextMenu: (event) => {
        elementProps.onContextMenu?.(event);
        if (event.defaultPrevented) return;
        if (multiple && !rearranging) {
          event.preventDefault();
          // A touch press and hold rearranges (phone) or does nothing; a right-click toggles the tile.
          const { nativeEvent } = event;
          if (nativeEvent instanceof PointerEvent && nativeEvent.pointerType === "touch") return;
          focusTile(tile.id);
          toggleSelected(tile);
          return;
        }
        if (!rearrangeable || rearranging) return;
        event.preventDefault();
        enterRearrange(tile.id);
      },
    });
    return (
      <StartCell
        key={tile.id}
        scale={drag?.id === tile.id ? 1.05 : rearranging && !isSelected && !checked ? 0.9 : 1}
        className="metro-start-cell"
        data-start-cell={tile.id}
        data-metro-motion-item={tile.id}
        data-selected={isSelected || checked ? "" : undefined}
        data-checked={checked ? "" : undefined}
        data-picked={draft?.id === tile.id ? "" : undefined}
        data-dragging={drag?.id === tile.id ? "" : undefined}
        data-drop-target={dropTarget(drag?.target).tile === tile.id ? "" : undefined}
        style={{
          gridColumn: `${placement.column + 1} / span ${placement.columnSpan}`,
          gridRow: `${placement.row + 1} / span ${placement.rowSpan}`,
        }}
        onPointerDown={(event) => onTilePointerDown(event, tile.id)}
        onPointerMove={(event) => {
          hold.onPointerMove(event);
          slide.onPointerMove(event);
        }}
        onPointerUp={(event) => {
          hold.onPointerUp(event);
          slide.onPointerUp(event);
        }}
        onPointerCancel={(event) => {
          hold.onPointerCancel(event);
          slide.onPointerCancel(event);
        }}
        onLostPointerCapture={slide.onLostPointerCapture}
        onPointerLeave={hold.onPointerLeave}
        onClickCapture={hold.onClickCapture}
      >
        <div className="metro-start-face">{tileElement}</div>
        {multiple && <SelectionMark />}
        {rearranging && isSelected && !drag && !draft && (
          <>
            <IconButton
              icon="unpin"
              label={labels.unpin(tile.name)}
              className="metro-start-unpin"
              onClick={() => unpin(tile)}
            />
            {sizesOf(tile).length > 1 && (
              <IconButton
                icon="zoom-out"
                label={labels.resize(tile.name)}
                className="metro-start-resize"
                onClick={() => resize(tile)}
              />
            )}
          </>
        )}
      </StartCell>
    );
  };

  const grid = (
    tiles: readonly T[],
    options: { bandColumns: number; rows?: number },
    labelledBy?: string,
  ): ReactNode => {
    // Desktop groups keep the full Start height so groups line up; the phone grid grows with its tiles.
    const layout = layoutTiles(
      tiles.map((tile) => tile.size),
      options,
    );
    const gridStyle: MetroStyle = {
      "--metro-start-grid-columns": options.rows === undefined ? options.bandColumns * 2 : Math.max(2, layout.columns),
      "--metro-start-grid-rows": options.rows === undefined ? Math.max(1, layout.rows) : options.rows * 2,
    };
    return (
      <ul className="metro-start-grid" {...(labelledBy ? { "aria-labelledby": labelledBy } : {})} style={gridStyle}>
        {tiles.map((tile, index) => {
          const placement = layout.placements[index];
          return placement && renderCell(tile, placement);
        })}
      </ul>
    );
  };

  return (
    <div
      {...props}
      ref={rootRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- preserve the div API and ref
      role="region"
      tabIndex={props.tabIndex ?? -1}
      aria-label={props["aria-label"] ?? labels.title}
      data-form-factor={formFactor}
      data-rearranging={rearranging ? "" : undefined}
      data-selection-mode={multiple ? "multiple" : undefined}
      data-reorderable={reorderable ? "" : undefined}
      data-dragging={drag ? "" : undefined}
      style={style}
      className={classes("metro-start", className)}
      onDragStart={(event) => {
        onScreenDragStart?.(event);
        // A link or image in a tile would start the browser's own drag and cancel the tile drag.
        const target = event.target instanceof Element ? event.target : null;
        if ((rearranging || reorderable) && target?.closest("[data-start-cell]")) event.preventDefault();
      }}
      onKeyDown={(event) => {
        onScreenKeyDown?.(event);
        if (event.key === "Escape" && !rearranging && selectedKeys.length > 0 && !event.defaultPrevented) {
          event.preventDefault();
          setSelectedKeys(emptyKeys);
          setAnnouncement(labels.selectedCount(0));
          return;
        }
        if (event.key === "Escape" && rearranging && !event.defaultPrevented) {
          event.preventDefault();
          if (draft) {
            const tile = allTiles.find((candidate) => candidate.id === draft.id);
            animateCollectionChange(root.current, () => {
              setMove(undefined);
              setFocusRequest({ id: draft.id });
            });
            if (tile) setAnnouncement(labels.canceled(tile.name));
          } else {
            exitRearrange();
          }
        }
      }}
    >
      {formFactor === "desktop" && <h1 className="metro-start-title metro-type--header">{labels.title}</h1>}
      <span id={hintId} className="metro-visually-hidden">
        {rearranging
          ? labels.rearrangeHint
          : labelOverrides?.hint
            ? labels.hint
            : multiple
              ? labels.selectionHint
              : rearrangeable
                ? labels.hint
                : "Arrow keys move between tiles."}
      </span>
      <span id={selectedId} hidden>
        {labels.selected}
      </span>
      <span className="metro-visually-hidden" aria-live="polite">
        {announcement}
      </span>
      {formFactor === "phone" ? (
        <div key="phone" ref={groupsRef} className="metro-start-groups">
          {grid(allTiles, { bandColumns: normalizeStartTracks(columns, 3) })}
        </div>
      ) : (
        <div key="desktop" ref={groupsRef} className="metro-start-groups">
          {displayedGroups.map((group, index) => {
            const nameId = `${hintId}-${group.id}`;
            return (
              <Fragment key={group.id}>
                <section className="metro-start-group" aria-labelledby={group.name ? nameId : undefined}>
                  {rearranging && onGroupNameChange ? (
                    <>
                      {group.name && (
                        <span id={nameId} className="metro-visually-hidden">
                          {group.name}
                        </span>
                      )}
                      <input
                        className="metro-start-group-input metro-type--subtitle"
                        aria-label={labels.groupName}
                        aria-describedby={group.name ? nameId : undefined}
                        defaultValue={group.name ?? ""}
                        onBlur={(event) => {
                          const name = event.currentTarget.value;
                          if (name !== (group.name ?? "")) onGroupNameChange(group.id, name);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                          event.preventDefault();
                          event.currentTarget.blur();
                          focusTile(group.tiles[0]?.id ?? activeId);
                        }}
                      />
                    </>
                  ) : group.name ? (
                    <h2 id={nameId} className="metro-start-group-name metro-type--subtitle">
                      {group.name}
                    </h2>
                  ) : (
                    <span className="metro-start-group-name" aria-hidden="true" />
                  )}
                  {grid(
                    group.tiles,
                    { bandColumns: 2, rows: normalizeStartTracks(rows, 4) },
                    group.name ? nameId : undefined,
                  )}
                </section>
                {drag && <NewGroupGap index={index + 1} targeted={dropTarget(drag.target).newGroup === index + 1} />}
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
