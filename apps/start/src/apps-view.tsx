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
  usePressAndHold,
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
      <button {...props} type="button" className="start-apps-sort metro-target" aria-label={`Sort ${sortNames[sort]}`}>
        {sortNames[sort]}
        <Icon name="down" />
      </button>
    );
  };
}

interface AppEntryProps {
  readonly entry: Entry;
  readonly group: string;
  readonly pinned: boolean;
  readonly selected: boolean;
  readonly selectionMode: boolean;
  readonly onSelect: (id: string, from: HTMLButtonElement) => void;
  readonly onLaunch: AppsViewProps["onLaunch"];
}

function AppEntry({ entry, group, pinned, selected, selectionMode, onSelect, onLaunch }: AppEntryProps): ReactElement {
  const button = useRef<HTMLButtonElement>(null);
  const icon = useRef<HTMLSpanElement>(null);
  const hold = usePressAndHold({
    onHold: () => {
      if (button.current) onSelect(entry.id, button.current);
    },
  });
  return (
    <button
      {...hold}
      ref={button}
      type="button"
      className="start-apps-item metro-target"
      data-metro-anchor={entry.id}
      data-metro-group-anchor={group}
      data-selected={selected || undefined}
      aria-pressed={selectionMode ? selected : undefined}
      onClick={(event) => {
        if (selectionMode) onSelect(entry.id, event.currentTarget);
        else onLaunch(entry.id, icon.current ?? event.currentTarget);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        // Press-and-hold handles touch and pen even when the browser also emits contextmenu.
        const native = event.nativeEvent;
        if ("pointerType" in native && (native.pointerType === "touch" || native.pointerType === "pen")) return;
        onSelect(entry.id, event.currentTarget);
      }}
      onKeyDown={(event) => {
        if (event.key !== " " || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing)
          return;
        event.preventDefault();
        if (!event.repeat) onSelect(entry.id, event.currentTarget);
      }}
    >
      <span ref={icon} className="start-apps-icon" style={{ background: entry.color }}>
        <Glyph name={entry.glyph} />
      </span>
      <span className="start-apps-name">{entry.name}</span>
      {pinned && <span className="metro-visually-hidden">, pinned to Start</span>}
      {selected && <Icon name="check" className="start-apps-check" />}
    </button>
  );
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
  const phone = platform === "phone";
  const { sort, usage, ...state } = useStart();
  const pinned = pinnedIds({ sort, usage, ...state });
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [zoomedOut, setZoomedOut] = useState(false);
  const [scope, setScope] = useState({ active, query });
  const selectionSource = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const searching = query.trim().length > 0;
  const groups = groupEntries(sort, usage, query);
  const empty = groups.every((group) => group.items.length === 0);
  if (scope.active !== active || scope.query !== query) {
    setScope({ active, query });
    setSelected([]);
    if (searching) setZoomedOut(false);
  }
  const toggle = (id: string, from: HTMLButtonElement): void => {
    selectionSource.current = from;
    setSelected((list) => (list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id]));
  };
  const clearSelection = (): void => {
    selectionSource.current?.focus();
    setSelected([]);
  };
  const selectionMode = active && selected.length > 0;
  const allPinned = selected.length > 0 && selected.every((id) => pinned.has(id));
  const back = (
    <button
      type="button"
      className="start-apps-button start-apps-button--up metro-target"
      aria-label="Back to Start"
      title="Back to Start"
      onClick={onBack}
    >
      <Glyph name="up" />
    </button>
  );

  return (
    <section ref={rootRef} className="start-apps" aria-labelledby={titleId} inert={!active}>
      <div className="start-apps-canvas">
        <header className="start-apps-header">
          {phone && back}
          <h1 id={titleId} tabIndex={-1} className="start-apps-title metro-type--header">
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
          locked={searching}
          zoomOutLabel="Show groups"
          groups={groups.map((group) => ({ id: group.id, label: group.label, summary: `${group.items.length}` }))}
        >
          <PanRegion
            label="All apps"
            orientation="responsive"
            className="start-apps-pan"
            contentClassName="start-apps-groups"
          >
            {empty && <output className="start-apps-empty">No apps match your search.</output>}
            {!empty &&
              groups.map((group) => (
                <section key={group.id} className="start-apps-group" aria-label={group.label}>
                  <h2 className="start-apps-group-name metro-type--subtitle" data-metro-anchor={group.id}>
                    {searching ? (
                      "Search results"
                    ) : (
                      <button
                        type="button"
                        className="start-apps-letter metro-target"
                        onClick={(event) => {
                          event.currentTarget.focus({ preventScroll: true });
                          setZoomedOut(true);
                        }}
                      >
                        {group.label}
                      </button>
                    )}
                  </h2>
                  <ul className="start-apps-list">
                    {group.items.map((entry) => (
                      <li key={entry.id}>
                        <AppEntry
                          entry={entry}
                          group={group.id}
                          pinned={pinned.has(entry.id)}
                          selected={selected.includes(entry.id)}
                          selectionMode={selectionMode}
                          onSelect={toggle}
                          onLaunch={onLaunch}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
          </PanRegion>
        </SemanticZoom>
        {!phone && back}
      </div>
      {active && (
        <AppBar
          label="App commands"
          open={selectionMode}
          visible={selectionMode}
          onOpenChange={(open) => {
            if (!open) setSelected([]);
          }}
          sticky
          reserveSpace
          edgeGestures={false}
          shortcut={false}
          focusOnOpen={false}
          restoreFocusTo={() => selectionSource.current}
          trigger={false}
          status={selectionMode ? `${selected.length} selected` : undefined}
          start={[
            <AppBarButton
              key="pin"
              icon={allPinned ? "unpin" : "pin"}
              label={allPinned ? "Unpin from Start" : "Pin to Start"}
              onClick={() => {
                if (allPinned) unpin(selected);
                else for (const id of selected) pin(id);
                clearSelection();
              }}
            />,
            <AppBarButton key="clear" icon="close" label="Clear selection" onClick={clearSelection} />,
          ]}
        />
      )}
    </section>
  );
}
