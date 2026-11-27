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
  renderItem?: ((group: ItemGroup<T>, empty: boolean) => ReactNode) | undefined;
  /** Called after the closing motion with the chosen group, or `null` when dismissed. */
  onClose: (key: string | null) => void;
}

const stagger = 20;

/** Cells of the enabled tiles from their on-screen rows, for 2-D arrow keys. */
function cellsOf(tiles: readonly HTMLElement[]): Cell[] {
  const tops = Array.from(new Set(tiles.map((tile) => Math.round(tile.offsetTop)))).sort((a, b) => a - b);
  const lanes = new Map<number, number>();
  return tiles.map((tile) => {
    const line = tops.indexOf(Math.round(tile.offsetTop));
    const lane = lanes.get(line) ?? 0;
    lanes.set(line, lane + 1);
    return { line, lane };
  });
}

/**
 * The jump list: a full-screen modal overlay (native `<dialog>`, so the page behind is inert) listing every group.
 * Tiles turn in with a feathered turnstile; choosing a group or pressing Escape turns them out again.
 */
export function JumpList<T>({ groups, current, layout, label, renderItem, onClose }: JumpListProps<T>): ReactElement {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const closing = useRef(false);
  const scope = useRef<AbortController | null>(null);

  const tiles = (): HTMLElement[] =>
    Array.from(dialog.current?.querySelectorAll<HTMLElement>(".metro-jump-list-item") ?? []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: opens once per mount; `current` picks the first focus.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    const all = tiles();
    const target =
      all.find((tile) => tile.dataset["group"] === current && !tile.matches(":disabled")) ??
      all.find((tile) => !tile.matches(":disabled"));
    target?.focus();
    const controller = new AbortController();
    scope.current = controller;
    closing.current = false;
    void turnstile(all, "forward-in", { feather: true, stagger, signal: controller.signal });
    return () => {
      controller.abort();
      scope.current = null;
      if (element.open) element.close();
    };
  }, []);

  const close = async (key: string | null): Promise<void> => {
    const signal = scope.current?.signal;
    if (closing.current || !signal) return;
    closing.current = true;
    await turnstile(tiles(), "forward-out", { feather: true, stagger, signal });
    if (signal.aborted) return;
    dialog.current?.close();
    onClose(key);
  };

  const navigate = (event: KeyboardEvent<HTMLDialogElement>): void => {
    if (event.key === "Escape") {
      // Handled here so the closing motion runs before the dialog closes.
      event.preventDefault();
      void close(null);
      return;
    }
    const move = keyToMove(event.key, "vertical", getComputedStyle(event.currentTarget).direction === "rtl");
    if (!move) return;
    const enabled = tiles().filter((tile) => !tile.matches(":disabled"));
    const index = enabled.indexOf(document.activeElement as HTMLElement);
    const next = enabled[moveFocus(cellsOf(enabled), Math.max(0, index), move, 3)];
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
