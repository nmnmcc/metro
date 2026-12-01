import {
  AppBar,
  AppBarButton,
  Icon,
  Menu,
  MenuCheckboxItem,
  PanRegion,
  SemanticZoom,
  TextField,
  useMetroPlatform,
} from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import { useId, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";

import { entries } from "./catalog.js";
import type { Entry } from "./catalog.js";
import { Glyph } from "./glyphs.js";
import { pin, pinnedIds, unpin, updateStart, useStart } from "./store.js";
import type { AppsSort } from "./store.js";

const sorts: readonly AppsSort[] = ["name", "category", "used"];
const sortNames: Readonly<Record<AppsSort, string>> = {
  name: "by name",
  category: "by category",
  used: "by most used",
};

interface Group {
  readonly id: string;
  readonly label: string;
  readonly items: readonly Entry[];
}

const byName = (a: Entry, b: Entry): number => a.name.localeCompare(b.name);

function groupEntries(sort: AppsSort, usage: Readonly<Record<string, number>>, query: string): Group[] {
  const needle = query.trim().toLocaleLowerCase();
  const list = entries.filter((entry) => entry.name.toLocaleLowerCase().includes(needle)).toSorted(byName);
  if (needle) return [{ id: "results", label: `Results for “${query.trim()}”`, items: list }];
  const keyOf = (entry: Entry): string => {
    if (sort === "category") return entry.category;
    if (sort === "used") return (usage[entry.id] ?? 0) > 0 ? "Most used" : "Not used yet";
    return entry.name.charAt(0).toLocaleUpperCase();
  };
  const groups = new Map<string, Entry[]>();
  const ordered =
    sort === "used" ? list.toSorted((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0) || byName(a, b)) : list;
  for (const entry of ordered) groups.set(keyOf(entry), [...(groups.get(keyOf(entry)) ?? []), entry]);
  const keys = [...groups.keys()];
  if (sort !== "used") keys.sort((a, b) => a.localeCompare(b));
  return keys.map((key) => ({ id: `group-${key}`, label: key, items: groups.get(key) ?? [] }));
}

function sortTrigger(sort: AppsSort) {
  return function SortTrigger(props: PopoverTriggerProps): ReactElement {
    return (
      <button {...props} type="button" className="start-apps-sort metro-target">
        {sortNames[sort]}
        <Icon name="down" />
      </button>
    );
  };
}

export interface AppsViewProps {
  readonly onLaunch: (id: string, from: HTMLElement) => void;
  readonly onBack: () => void;
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly active: boolean;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
}

/** All apps, sorted by name, category or use, with Semantic Zoom, search, and Pin to Start. */
export function AppsView({ onLaunch, onBack, rootRef, active, query, onQueryChange }: AppsViewProps): ReactElement {
  const platform = useMetroPlatform();
  const { sort, usage, ...state } = useStart();
  const pinned = pinnedIds({ sort, usage, ...state });
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [zoomedOut, setZoomedOut] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const groups = groupEntries(sort, usage, query);
  const toggle = (id: string): void =>
    setSelected((list) => (list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id]));
  const allPinned = selected.length > 0 && selected.every((id) => pinned.has(id));

  return (
    <section ref={rootRef} className="start-apps" aria-labelledby={titleId} inert={!active}>
      <div ref={canvas} className="start-apps-canvas">
        <header className="start-apps-header">
          <h1 id={titleId} className="start-apps-title metro-type--header">
            Apps
          </h1>
          <Menu placement="bottom" trigger={sortTrigger(sort)}>
            {sorts.map((value) => (
              <MenuCheckboxItem
                key={value}
                checked={sort === value}
                onCheckedChange={() => updateStart((current) => ({ ...current, sort: value }))}
              >
                {sortNames[value]}
              </MenuCheckboxItem>
            ))}
          </Menu>
          <TextField
            type="search"
            aria-label="Search apps"
            placeholder="Search"
            className="start-apps-search-input"
            fieldClassName="start-apps-search"
            value={query}
            onValueChange={onQueryChange}
            clearButton
          />
        </header>
        <SemanticZoom
          className="start-apps-zoom"
          label="App groups"
          axis="responsive"
          zoomedOut={zoomedOut}
          onZoomedOutChange={setZoomedOut}
          zoomOutLabel="Show groups"
          groups={groups.map((group) => ({ id: group.id, label: group.label, summary: `${group.items.length}` }))}
        >
          <PanRegion
            label="All apps"
            orientation={platform === "phone" ? "vertical" : "horizontal"}
            className="start-apps-pan"
            contentClassName="start-apps-groups"
          >
            {groups.map((group) => (
              <section key={group.id} className="start-apps-group" aria-label={group.label}>
                <h2 className="start-apps-group-name metro-type--subtitle" data-metro-anchor={group.id}>
                  <button type="button" className="start-apps-letter" onClick={() => setZoomedOut(true)}>
                    {group.label}
                  </button>
                </h2>
                <ul className="start-apps-list">
                  {group.items.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        className="start-apps-item metro-target"
                        data-selected={selected.includes(entry.id) ? "" : undefined}
                        aria-pressed={selected.includes(entry.id) ? true : undefined}
                        onClick={(event) => {
                          if (selected.length > 0) toggle(entry.id);
                          else onLaunch(entry.id, event.currentTarget.querySelector("span") ?? event.currentTarget);
                        }}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          toggle(entry.id);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== " ") return;
                          event.preventDefault();
                          toggle(entry.id);
                        }}
                      >
                        <span className="start-apps-icon" style={{ background: entry.color }}>
                          <Glyph name={entry.glyph} />
                        </span>
                        <span className="start-apps-name">{entry.name}</span>
                        {pinned.has(entry.id) && <span className="metro-visually-hidden">, pinned to Start</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </PanRegion>
        </SemanticZoom>
        <button
          type="button"
          className="start-apps-button start-apps-button--up metro-target"
          aria-label="Start"
          onClick={onBack}
        >
          <Glyph name="up" />
        </button>
      </div>
      {selected.length > 0 && (
        <AppBar
          label="App commands"
          open={selected.length > 0}
          onOpenChange={(open) => {
            if (!open) setSelected([]);
          }}
          sticky
          focusOnOpen={false}
          trigger={false}
          status={selected.length > 0 ? `${selected.length} selected` : undefined}
          start={
            <>
              <AppBarButton
                icon={allPinned ? "unpin" : "pin"}
                label={allPinned ? "Unpin from Start" : "Pin to Start"}
                onClick={() => {
                  if (allPinned) unpin(selected);
                  else for (const id of selected) pin(id);
                  setSelected([]);
                }}
              />
              <AppBarButton icon="close" label="Clear selection" onClick={() => setSelected([])} />
            </>
          }
        />
      )}
    </section>
  );
}
