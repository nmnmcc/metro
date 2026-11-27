import { IconButton } from "@nmnmcc/metro-controls";
import { classes, useControllableState, useMetroPlatform, usePressAndHold } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import {
  animateCollectionChange,
  cancelCollectionMotion,
  curves,
  durations,
  startMotion,
  useMotionChange,
} from "@nmnmcc/metro-motion";
import { cloneElement, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
} from "react";
import type { TileSize } from "../content/tile-content.js";
import { layoutTiles, moveTile, nearestInDirection, updateTile } from "./layout.js";
import type { GridDirection, StartGroup } from "./layout.js";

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
  groupName: string;
}

const defaultLabels: StartScreenLabels = {
  title: "Start",
  hint: "Arrow keys move between tiles. Press and hold, or open the context menu, to rearrange.",
  rearrangeHint:
    "Rearranging. Space picks up or drops the tile, arrow keys move it, Delete unpins it, Escape finishes.",
  unpin: (name) => `Unpin ${name}`,
  resize: (name) => `Resize ${name}`,
  picked: (name) => `${name} picked up`,
  dropped: (name) => `${name} dropped`,
  groupName: "Group name",
};

export interface TileRenderState {
  readonly rearranging: boolean;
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
  /** Called after a tile is unpinned while rearranging. */
  onUnpin?: (tile: T) => void;
  /** Desktop: lets the user name groups while rearranging. */
  onGroupNameChange?: (groupId: string, name: string) => void;
  labels?: Partial<StartScreenLabels>;
}

const keys: Readonly<Record<string, GridDirection>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

/**
 * Start: the launch surface of pinned tiles. Desktop: named groups of tiles that pan horizontally, each group
 * filling columns two medium tiles wide, `rows` deep (small 70, medium 150, wide 310 × 150, large 310 × 310, 10px
 * apart, 80px between groups). Phone: one vertical grid of small, medium and wide tiles in `columns` medium columns
 * (2 columns: medium 210 × 210, 12px apart). Arrow keys move focus between tiles by position (across groups), Home
 * and End jump to the ends. Rearranging (press and hold, the context menu, or `rearranging`) lifts the tiles: drag
 * a tile, or pick it up with Space and move it with the arrow keys; unpin and resize controls appear on the
 * selected tile; tiles slide to their new places.
 */
export function StartScreen<T extends StartTile>({
  groups: groupsProp,
  defaultGroups = [],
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
  labels: labelOverrides,
  className,
  style,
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
  const [active, setActive] = useState<string | undefined>(undefined);
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const [announcement, setAnnouncement] = useState("");
  const [dragging, setDragging] = useState<string | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const hintId = useId();
  useLayoutEffect(() => {
    const element = root.current;
    return () => {
      if (element) cancelCollectionMotion(element);
    };
  }, []);

  const allTiles = useMemo(() => groups.flatMap((group) => group.tiles), [groups]);
  const activeId = active && allTiles.some((tile) => tile.id === active) ? active : allTiles[0]?.id;
  const selected = rearranging ? (picked ?? activeId) : undefined;

  const change = (next: readonly StartGroup<T>[]): void => {
    animateCollectionChange(root.current, () => setGroups(next));
  };
  const focusTile = (id: string | undefined): void => {
    if (!id) return;
    setActive(id);
    root.current?.querySelector<HTMLElement>(`[data-start-tile="${CSS.escape(id)}"]`)?.focus();
  };
  const enterRearrange = (id?: string): void => {
    if (!rearrangeable) return;
    setRearranging(true);
    if (id) setActive(id);
  };
  const exitRearrange = (): void => {
    setPicked(undefined);
    setRearranging(false);
  };
  const sizesOf = (tile: T): readonly TileSize[] =>
    sizesFor?.(tile) ?? (formFactor === "phone" ? ["small", "medium", "wide"] : ["small", "medium", "wide", "large"]);
  const resize = (tile: T): void => {
    const sizes = sizesOf(tile);
    const next = sizes[(sizes.indexOf(tile.size) + 1) % sizes.length] ?? tile.size;
    change(updateTile(groups, tile.id, (entry) => ({ ...entry, size: next })));
  };
  const unpin = (tile: T): void => {
    const index = allTiles.findIndex((entry) => entry.id === tile.id);
    const neighbor = allTiles[index + 1] ?? allTiles[index - 1];
    change(updateTile(groups, tile.id, () => null));
    setPicked(undefined);
    onUnpin?.(tile);
    requestAnimationFrame(() => focusTile(neighbor?.id));
  };

  const neighbor = (id: string, direction: GridDirection): string | undefined => {
    const elements = [...(root.current?.querySelectorAll<HTMLElement>("[data-start-tile]") ?? [])];
    const boxes = elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    });
    const from = elements.findIndex((element) => element.dataset["startTile"] === id);
    const index = nearestInDirection(boxes, from, direction);
    return index === undefined ? undefined : elements[index]?.dataset["startTile"];
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, tile: T): void => {
    const direction = keys[event.key];
    if (direction) {
      event.preventDefault();
      const target = neighbor(tile.id, direction);
      if (!target) return;
      if (rearranging && picked === tile.id) {
        change(moveTile(groups, tile.id, target));
        requestAnimationFrame(() => focusTile(tile.id));
      } else {
        focusTile(target);
      }
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      focusTile(event.key === "Home" ? allTiles[0]?.id : allTiles.at(-1)?.id);
      return;
    }
    if (!rearranging) {
      if (event.key === "F10" && event.shiftKey) {
        event.preventDefault();
        enterRearrange(tile.id);
      }
      return;
    }
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (picked === tile.id) {
        setPicked(undefined);
        setAnnouncement(labels.dropped(tile.name));
      } else {
        setPicked(tile.id);
        setAnnouncement(labels.picked(tile.name));
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (picked) setPicked(undefined);
      else exitRearrange();
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      unpin(tile);
    }
  };

  // Pointer rearranging: drag a tile over another to take its place.
  const drag = useRef<{ id: string; pointer: number; x: number; y: number; moved: boolean } | null>(null);
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>, tile: T): void => {
    if (!rearranging || event.button > 0) return;
    drag.current = { id: tile.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>): void => {
    const state = drag.current;
    if (!state || state.pointer !== event.pointerId) return;
    if (!state.moved && Math.hypot(event.clientX - state.x, event.clientY - state.y) < 10.2) return;
    if (!state.moved) {
      state.moved = true;
      setDragging(state.id);
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    }
    const over = document
      .elementsFromPoint(event.clientX, event.clientY)
      .map((element) => element.closest<HTMLElement>("[data-start-cell]"))
      .find((cell) => cell && cell.dataset["startCell"] !== state.id);
    const target = over?.dataset["startCell"];
    if (target) change(moveTile(groups, state.id, target));
  };
  const endDrag = (): void => {
    if (drag.current?.moved) setDragging(undefined);
    drag.current = null;
  };

  // Press and hold enters rearranging (touch and pen; the mouse uses the context menu).
  const holdTarget = useRef<string | undefined>(undefined);
  const hold = usePressAndHold({
    onHold: () => enterRearrange(holdTarget.current),
    disabled: !rearrangeable || rearranging,
  });

  const renderCell = (
    tile: T,
    placement: { column: number; row: number; columnSpan: number; rowSpan: number },
  ): ReactNode => {
    const isSelected = selected === tile.id;
    const element = renderTile(tile, { rearranging, selected: isSelected });
    const elementProps = element.props as Record<string, unknown>;
    const tileElement = cloneElement(element as ReactElement<Record<string, unknown>>, {
      tabIndex: tile.id === activeId ? 0 : -1,
      "data-start-tile": tile.id,
      "aria-describedby": classes(elementProps["aria-describedby"] as string | undefined, hintId),
      onFocus: (event: unknown) => {
        setActive(tile.id);
        (elementProps["onFocus"] as ((event: unknown) => void) | undefined)?.(event);
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        (elementProps["onKeyDown"] as ((event: KeyboardEvent<HTMLElement>) => void) | undefined)?.(event);
        if (!event.defaultPrevented) onKeyDown(event, tile);
      },
      onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => {
        if (!rearranging) return;
        // While rearranging, a tap selects instead of launching.
        event.preventDefault();
        event.stopPropagation();
        setActive(tile.id);
      },
      onContextMenu: (event: { preventDefault: () => void }) => {
        if (!rearrangeable || rearranging) return;
        event.preventDefault();
        enterRearrange(tile.id);
      },
    });
    return (
      <StartCell
        key={tile.id}
        scale={dragging === tile.id ? 1.05 : rearranging && !isSelected ? 0.9 : 1}
        role="listitem"
        className="metro-start-cell"
        data-start-cell={tile.id}
        data-metro-motion-item={tile.id}
        data-selected={isSelected ? "" : undefined}
        data-picked={picked === tile.id ? "" : undefined}
        data-dragging={dragging === tile.id ? "" : undefined}
        style={{
          gridColumn: `${placement.column + 1} / span ${placement.columnSpan}`,
          gridRow: `${placement.row + 1} / span ${placement.rowSpan}`,
        }}
        onPointerDown={(event) => {
          onPointerDown(event, tile);
          if (!rearranging) hold.onPointerDown(event);
        }}
        onPointerMove={(event) => {
          onPointerMove(event);
          hold.onPointerMove(event);
        }}
        onPointerUp={() => {
          endDrag();
          hold.onPointerUp();
        }}
        onPointerCancel={() => {
          endDrag();
          hold.onPointerCancel();
        }}
        onPointerLeave={hold.onPointerLeave}
        onClickCapture={hold.onClickCapture}
        onLostPointerCapture={endDrag}
      >
        {tileElement}
        {rearranging && isSelected && (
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
    return (
      <div
        role="list"
        className="metro-start-grid"
        {...(labelledBy ? { "aria-labelledby": labelledBy } : {})}
        style={
          {
            "--metro-start-grid-columns":
              options.rows === undefined ? options.bandColumns * 2 : Math.max(2, layout.columns),
            "--metro-start-grid-rows": options.rows === undefined ? Math.max(1, layout.rows) : options.rows * 2,
          } as MetroStyle
        }
        onPointerDownCapture={(event) => {
          holdTarget.current = (event.target as Element).closest<HTMLElement>("[data-start-cell]")?.dataset[
            "startCell"
          ];
        }}
      >
        {tiles.map((tile, index) => renderCell(tile, layout.placements[index] as (typeof layout.placements)[number]))}
      </div>
    );
  };

  return (
    <div
      {...props}
      ref={root}
      role="region"
      aria-label={props["aria-label"] ?? labels.title}
      data-form-factor={formFactor}
      data-rearranging={rearranging ? "" : undefined}
      style={style}
      className={classes("metro-start", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && rearranging && !event.defaultPrevented) {
          event.preventDefault();
          exitRearrange();
        }
      }}
    >
      {formFactor === "desktop" && <h1 className="metro-start-title metro-type--header">{labels.title}</h1>}
      <span id={hintId} className="metro-visually-hidden">
        {rearranging ? labels.rearrangeHint : labels.hint}
      </span>
      <span className="metro-visually-hidden" aria-live="polite">
        {announcement}
      </span>
      {formFactor === "phone" ? (
        <div className="metro-start-groups">{grid(allTiles, { bandColumns: columns })}</div>
      ) : (
        <div className="metro-start-groups">
          {groups.map((group) => {
            const nameId = `${hintId}-${group.id}`;
            return (
              <section key={group.id} className="metro-start-group" aria-labelledby={group.name ? nameId : undefined}>
                {rearranging && onGroupNameChange ? (
                  <input
                    id={nameId}
                    className="metro-start-group-input metro-type--subtitle"
                    aria-label={labels.groupName}
                    defaultValue={group.name ?? ""}
                    onBlur={(event) => onGroupNameChange(group.id, event.target.value)}
                  />
                ) : group.name ? (
                  <h2 id={nameId} className="metro-start-group-name metro-type--subtitle">
                    {group.name}
                  </h2>
                ) : (
                  <span className="metro-start-group-name" aria-hidden="true" />
                )}
                {grid(group.tiles, { bandColumns: 2, rows }, group.name ? nameId : undefined)}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StartCell({ scale, ...props }: ComponentPropsWithRef<"div"> & { scale: number }): ReactElement {
  const cell = useRef<HTMLDivElement>(null);
  useMotionChange(cell, scale, (element, next, before) =>
    startMotion(element, [{ "--metro-start-scale": before }, { "--metro-start-scale": next }], {
      duration: durations.standard,
      easing: curves.decelerate,
    }),
  );
  return <div {...props} ref={cell} />;
}
