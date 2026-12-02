import { StartScreen, useMediaQuery, useMetroPlatform } from "@nmnmcc/metro";
import type { StartGroup, StartTile } from "@nmnmcc/metro";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";

import { entryOf } from "./catalog.js";
import type { GroupPlan } from "./catalog.js";
import { CustomizeBar } from "./customize-bar.js";
import { Glyph } from "./glyphs.js";
import { StartHeader } from "./header.js";
import { PatternArt, readablePatternAccent } from "./patterns.js";
import { updateStart, useStart } from "./store.js";
import { renderStartTile } from "./tile.js";
import { useStartInput } from "./use-start-input.js";

function toScreen(groups: readonly GroupPlan[]): StartGroup<StartTile>[] {
  return groups.map((group) => ({
    id: group.id,
    name: group.name,
    tiles: group.tiles.map((tile) => ({ id: tile.id, name: entryOf(tile.id).name, size: tile.size })),
  }));
}

function fromScreen(groups: readonly StartGroup<StartTile>[], names: readonly GroupPlan[]): GroupPlan[] {
  return groups.flatMap((group): GroupPlan[] => {
    const tiles = group.tiles.map(({ id, size }) => ({ id, size }));
    if (tiles.length === 0) return [];
    return [{ id: group.id, name: names.find((entry) => entry.id === group.id)?.name ?? "", tiles }];
  });
}

export interface StartViewProps {
  readonly paused: boolean;
  readonly onLaunch: (id: string, from: HTMLElement) => void;
  readonly onShowApps: (button: HTMLButtonElement) => void;
  readonly rootRef: RefObject<HTMLDivElement | null>;
}

/** The Start screen: the title, the account corner, groups of live tiles and the Apps arrow. */
export function StartView({ paused, onLaunch, onShowApps, rootRef }: StartViewProps): ReactElement {
  const platform = useMetroPlatform();
  const { groups, quiet, moreTiles, clearedAt, personalization } = useStart();
  const widePhone = useMediaQuery("(min-width: 22.5em)");
  const dense = moreTiles && (platform === "desktop" || widePhone);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [customizing, setCustomizing] = useState(false);
  const [barOpen, setBarOpen] = useState(false);
  const [rows, setRows] = useState(4);
  const canvas = useRef<HTMLDivElement>(null);
  const background = useRef<HTMLDivElement>(null);
  useStartInput(canvas, background);

  const screenGroups = useMemo(() => toScreen(groups), [groups]);
  useLayoutEffect(() => {
    if (platform === "phone") return;
    const scroller = canvas.current?.querySelector<HTMLElement>(".metro-start-groups");
    if (!scroller) return;
    const measure = (): void => {
      const rem = Number(getComputedStyle(document.documentElement).fontSize.replace(/px$/u, ""));
      // A medium row and its gap take 10rem. The group label and end padding take 2.125rem.
      const available = scroller.clientHeight - 2.125 * rem;
      // Large tiles need at least two medium rows, including in a short window that can scroll down.
      setRows(Math.max(2, Math.min(7, Math.floor(available / (10 * rem)))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [platform]);

  const pinned = new Set(groups.flatMap((group) => group.tiles.map((tile) => tile.id)));
  const chosen = selected.filter((id) => pinned.has(id));
  const select = (next: readonly string[]): void => {
    setSelected(next);
    setBarOpen(next.length > 0 || customizing);
  };
  const clear = (): void => {
    setSelected([]);
    setCustomizing(false);
    setBarOpen(false);
  };

  return (
    <div ref={rootRef} className="start-view" data-more-tiles={dense ? "" : undefined}>
      <div ref={background} className="start-pattern">
        <PatternArt id={personalization.pattern} accent={readablePatternAccent(personalization.accent)} repeat={4} />
      </div>
      <div ref={canvas} className="start-canvas">
        {platform === "desktop" ? <StartHeader /> : <h1 className="metro-visually-hidden">Start</h1>}
        <StartScreen<StartTile>
          className="start-screen"
          groups={screenGroups}
          onGroupsChange={(next) => updateStart((state) => ({ ...state, groups: fromScreen(next, state.groups) }))}
          rows={rows}
          columns={dense ? 3 : 2}
          rearrangeable
          reorderable
          selectionMode="multiple"
          selectedKeys={chosen}
          onSelectionChange={select}
          rearranging={customizing}
          onRearrangingChange={(next) => {
            setCustomizing(next);
            setBarOpen(next || chosen.length > 0);
            const focused = document.activeElement?.closest<HTMLElement>("[data-start-tile]")?.dataset["startTile"];
            if (next && focused && chosen.length === 0) setSelected([focused]);
          }}
          sizesFor={(tile) => entryOf(tile.id).sizes}
          onGroupNameChange={(id, name) =>
            updateStart((state) => ({
              ...state,
              groups: state.groups.map((group) => (group.id === id ? { ...group, name } : group)),
            }))
          }
          labels={{
            hint: "Arrow keys move between tiles. Space selects a tile, Enter opens it. Ctrl+Tab shows all apps.",
          }}
          renderTile={(tile) =>
            renderStartTile(tile, {
              live: !quiet.includes(tile.id),
              clearedAt,
              paused: paused || customizing,
              onLaunch: (id, from) => {
                if (chosen.length > 0) clear();
                onLaunch(id, from);
              },
            })
          }
        />
        <button
          type="button"
          className="start-apps-button metro-target"
          aria-label="All apps"
          onClick={(event) => onShowApps(event.currentTarget)}
        >
          <Glyph name="down" />
          {platform === "phone" && <span>All apps</span>}
        </button>
      </div>
      {(platform === "desktop" || barOpen) && (
        <CustomizeBar
          selected={chosen}
          open={barOpen}
          onOpenChange={(open) => {
            setBarOpen(open);
            if (!open) {
              setSelected([]);
              setCustomizing(false);
            }
          }}
          customizing={customizing}
          onCustomize={() => {
            setCustomizing(!customizing);
            if (customizing) clear();
          }}
          onClear={clear}
          canvasRef={canvas}
        />
      )}
    </div>
  );
}
