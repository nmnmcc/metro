import { IconButton } from "@nmnmcc/metro-controls";
import { useEvent } from "@nmnmcc/metro-core";
import { turnstile, useTilt } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
import type { KeyboardEvent, ReactElement, ReactNode } from "react";

import { keyToMove, moveFocus } from "../shared/navigation.js";
import type { Cell } from "../shared/navigation.js";
import type { ItemGroup } from "../shared/types.js";

export interface JumpListProps<T> {
  groups: readonly ItemGroup<T>[];
  /** Key of the group whose header opened the list; its tile receives focus. */
  current: string;
  layout: "grid" | "list";
  label: string;
  dismissLabel: string;
  renderItem?: ((group: ItemGroup<T>, empty: boolean) => ReactNode) | undefined;
  /** Runs after the closing motion with the chosen group, or `null` when dismissed. */
  onClose: (key: string | null) => void;
}

const stagger = 20;

/** Reads the full grid so disabled tiles still occupy their visual lanes. */
function cellsOf(tiles: readonly HTMLButtonElement[]): Cell[] {
  const tops = Array.from(new Set(tiles.map((tile) => Math.round(tile.offsetTop)))).toSorted((a, b) => a - b);
  const lanes = new Map<number, number>();
  return tiles.flatMap((tile) => {
    const line = tops.indexOf(Math.round(tile.offsetTop));
    const lane = lanes.get(line) ?? 0;
    lanes.set(line, lane + 1);
    return tile.disabled ? [] : [{ line, lane }];
  });
}

function tilesOf(dialog: HTMLDialogElement): HTMLButtonElement[] {
  return Array.from(dialog.querySelectorAll<HTMLButtonElement>(".metro-jump-list-item"));
}

function visibleTiles(tiles: readonly HTMLButtonElement[], viewport: HTMLElement | null): HTMLButtonElement[] {
  if (!viewport) return [];
  const { scrollTop, clientHeight } = viewport;
  return tiles.filter(
    (tile) => tile.offsetTop + tile.offsetHeight > scrollTop && tile.offsetTop < scrollTop + clientHeight,
  );
}

/**
 * The jump list: a full-screen modal overlay (native `<dialog>`, so the page behind is inert) listing every group.
 * Tiles turn in with a feathered turnstile; choosing a group or pressing Escape turns them out again.
 */
export function JumpList<T>({
  groups,
  current,
  layout,
  label,
  dismissLabel,
  renderItem,
  onClose,
}: JumpListProps<T>): ReactElement {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const dismiss = useRef<HTMLButtonElement | null>(null);
  const request = useRef<{ key: string | null } | null>(null);
  const scope = useRef<AbortController | null>(null);
  const onClosed = useEvent(onClose);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    const all = tilesOf(element);
    const enabled = all.filter((tile) => !tile.disabled);
    const target = enabled.find((tile) => tile.dataset["group"] === current) ?? enabled[0] ?? dismiss.current;
    target?.focus();
    const controller = new AbortController();
    scope.current = controller;
    request.current = null;
    void turnstile(visibleTiles(all, viewport.current), "forward-in", {
      feather: true,
      stagger,
      signal: controller.signal,
    });
    return () => {
      controller.abort();
      scope.current = null;
      if (element.open) element.close();
    };
  }, [current]);

  const close = async (key: string | null): Promise<void> => {
    const element = dialog.current;
    const signal = scope.current?.signal;
    if (!element?.open || !signal) return;
    const pending = request.current !== null;
    request.current = { key };
    if (pending) return;
    await turnstile(visibleTiles(tilesOf(element), viewport.current), "forward-out", {
      feather: true,
      stagger,
      signal,
    });
    if (signal.aborted) return;
    element.close();
    onClosed(request.current.key);
  };

  const navigate = (event: KeyboardEvent<HTMLDialogElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const element = event.currentTarget;
    if (event.key === "Escape") {
      // Handled here so the closing motion runs before the dialog closes.
      event.preventDefault();
      void close(null);
      return;
    }
    const move = keyToMove(event.key, "vertical", getComputedStyle(element).direction === "rtl");
    if (!move && event.key !== "Tab") return;
    const all = tilesOf(element);
    const enabled = all.filter((tile) => !tile.disabled);
    const active = element.ownerDocument.activeElement;
    if (!move) {
      const first = dismiss.current;
      const last = enabled.at(-1) ?? first;
      const next = event.shiftKey && active === first ? last : !event.shiftKey && active === last ? first : null;
      if (!next) return;
      event.preventDefault();
      next.focus();
      return;
    }
    const index = enabled.findIndex((tile) => tile === active);
    if (index < 0) return;
    const page = new Set(visibleTiles(all, viewport.current).map((tile) => tile.offsetTop)).size - 1;
    const next = enabled[moveFocus(cellsOf(all), index, move, page)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return (
    <dialog
      ref={dialog}
      className="metro-jump-list"
      data-layout={layout}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        void close(null);
      }}
      onKeyDown={navigate}
    >
      <IconButton
        ref={dismiss}
        className="metro-jump-list-close"
        icon="close"
        label={dismissLabel}
        onClick={() => void close(null)}
      />
      <div className="metro-jump-list-scroll" ref={viewport}>
        <div className="metro-jump-list-items">
          {groups.map((group) => {
            const empty = group.items.length === 0;
            return (
              <JumpListTile key={group.key} group={group.key} empty={empty} onChoose={() => void close(group.key)}>
                {renderItem?.(group, empty) ?? group.label ?? group.key}
              </JumpListTile>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}

function JumpListTile({
  group,
  empty,
  onChoose,
  children,
}: {
  group: string;
  empty: boolean;
  onChoose: () => void;
  children: ReactNode;
}): ReactElement {
  const tilt = useTilt<HTMLButtonElement>({ disabled: empty });
  return (
    <button
      ref={tilt}
      type="button"
      className="metro-jump-list-item"
      data-group={group}
      disabled={empty}
      onClick={onChoose}
    >
      {children}
    </button>
  );
}
