import type { TileSize } from "@nmnmcc/metro";
import { useSyncExternalStore } from "react";

import { defaultGroups, entryById } from "./catalog.js";
import type { GroupPlan, TilePlan } from "./catalog.js";

export type ThemeSetting = "system" | "light" | "dark";
export type AppsSort = "name" | "category" | "used";

export interface Personalization {
  readonly background: string;
  readonly accent: string;
  readonly pattern: string;
}

export interface StartState {
  readonly groups: readonly GroupPlan[];
  /** Tiles whose live updates the user turned off. */
  readonly quiet: readonly string[];
  readonly personalization: Personalization;
  readonly theme: ThemeSetting;
  readonly moreTiles: boolean;
  readonly usage: Readonly<Record<string, number>>;
  readonly sort: AppsSort;
  /** Personal tile updates older than this are hidden until new ones arrive (they do on the next visit). */
  readonly clearedAt: number;
}

const storageKey = "metro-start:v1";
const sizes: readonly TileSize[] = ["small", "medium", "wide", "large"];
const themes: readonly ThemeSetting[] = ["system", "light", "dark"];
const sorts: readonly AppsSort[] = ["name", "category", "used"];

export const initialState: StartState = {
  groups: defaultGroups,
  quiet: [],
  personalization: { background: "#1d1d6b", accent: "#5b5bd6", pattern: "ribbons" },
  theme: "system",
  moreTiles: false,
  usage: {},
  sort: "name",
  clearedAt: 0,
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const text = (value: unknown, fallback: string): string => (typeof value === "string" ? value : fallback);
const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T): T =>
  list.find((entry) => entry === value) ?? fallback;

function readTile(value: unknown): TilePlan[] {
  if (!isRecord(value) || typeof value["id"] !== "string") return [];
  const entry = entryById.get(value["id"]);
  if (!entry) return [];
  const size = oneOf(sizes, value["size"], entry.sizes[1] ?? "medium");
  return [{ id: entry.id, size: entry.sizes.includes(size) ? size : (entry.sizes[0] ?? "medium") }];
}

function readGroups(value: unknown): readonly GroupPlan[] {
  if (!Array.isArray(value)) return initialState.groups;
  const seenTiles = new Set<string>();
  const seenGroups = new Set<string>();
  return value.flatMap((group: unknown): GroupPlan[] => {
    if (!isRecord(group)) return [];
    const id = group["id"];
    if (typeof id !== "string" || seenGroups.has(id) || !Array.isArray(group["tiles"])) return [];
    const tiles = group["tiles"].flatMap(readTile).filter((tile) => !seenTiles.has(tile.id) && seenTiles.add(tile.id));
    if (tiles.length === 0) return [];
    seenGroups.add(id);
    return [{ id, name: text(group["name"], ""), tiles }];
  });
}

function read(): StartState {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!isRecord(stored)) return initialState;
    const look = isRecord(stored["personalization"]) ? stored["personalization"] : {};
    const usage = isRecord(stored["usage"]) ? stored["usage"] : {};
    return {
      groups: readGroups(stored["groups"]),
      quiet: Array.isArray(stored["quiet"]) ? stored["quiet"].filter((id): id is string => typeof id === "string") : [],
      personalization: {
        background: text(look["background"], initialState.personalization.background),
        accent: text(look["accent"], initialState.personalization.accent),
        pattern: text(look["pattern"], initialState.personalization.pattern),
      },
      theme: oneOf(themes, stored["theme"], "system"),
      moreTiles: stored["moreTiles"] === true,
      usage: Object.fromEntries(
        Object.entries(usage).flatMap(([id, count]) => (typeof count === "number" ? [[id, count] as const] : [])),
      ),
      sort: oneOf(sorts, stored["sort"], "name"),
      clearedAt: 0,
    };
  } catch {
    return initialState;
  }
}

let state: StartState = read();
const listeners = new Set<() => void>();

export function updateStart(change: (current: StartState) => StartState): void {
  const next = change(state);
  if (next === state) return;
  state = next;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Private windows may refuse storage; the layout still works for this visit.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useStart(): StartState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initialState,
  );
}

export const pinnedIds = (current: StartState): ReadonlySet<string> =>
  new Set(current.groups.flatMap((group) => group.tiles.map((tile) => tile.id)));

export function countLaunch(id: string): void {
  updateStart((current) => ({ ...current, usage: { ...current.usage, [id]: (current.usage[id] ?? 0) + 1 } }));
}

export function pin(id: string): void {
  const entry = entryById.get(id);
  if (!entry) return;
  updateStart((current) => {
    if (pinnedIds(current).has(id)) return current;
    const tile: TilePlan = { id, size: entry.sizes.includes("medium") ? "medium" : (entry.sizes[0] ?? "medium") };
    const last = current.groups.at(-1);
    const groups = last
      ? current.groups.map((group) => (group === last ? { ...group, tiles: [...group.tiles, tile] } : group))
      : [{ id: crypto.randomUUID(), name: "", tiles: [tile] }];
    return { ...current, groups };
  });
}

export function unpin(ids: readonly string[]): void {
  updateStart((current) => ({
    ...current,
    groups: current.groups
      .map((group) => ({ ...group, tiles: group.tiles.filter((tile) => !ids.includes(tile.id)) }))
      .filter((group) => group.tiles.length > 0),
  }));
}

export function resize(id: string, size: TileSize): void {
  updateStart((current) => ({
    ...current,
    groups: current.groups.map((group) => ({
      ...group,
      tiles: group.tiles.map((tile) => (tile.id === id ? { ...tile, size } : tile)),
    })),
  }));
}

export function setLive(ids: readonly string[], on: boolean): void {
  updateStart((current) => ({
    ...current,
    quiet: on ? current.quiet.filter((id) => !ids.includes(id)) : [...new Set([...current.quiet, ...ids])],
  }));
}
