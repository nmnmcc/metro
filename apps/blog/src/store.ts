import { useSyncExternalStore } from "react";

import { seedCategories, seedItems, thumbnails } from "./library.js";
import type { Category, SavedItem, Section, Thumbnail } from "./library.js";

export interface CategoryCounts {
  readonly all: number;
  readonly deleted: number;
  readonly byCategory: ReadonlyMap<string, number>;
}

export type ThemeSetting = "system" | "light" | "dark";

export interface Settings {
  readonly showThumbnails: boolean;
  readonly sync: boolean;
  readonly theme: ThemeSetting;
}

const themeSettings: readonly ThemeSetting[] = ["system", "light", "dark"];

export interface ReadingState {
  readonly items: readonly SavedItem[];
  readonly categories: readonly Category[];
  readonly settings: Settings;
}

/** Items stay in Recently deleted this long before they are removed for good. */
export const keepDeletedDays = 30;
const keepDeleted = keepDeletedDays * 86_400_000;
const storageKey = "reading-list:v1";
const defaultSettings: Settings = { showThumbnails: true, sync: true, theme: "system" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function readSections(value: unknown): Section[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (!isRecord(entry) || !isStrings(entry["paragraphs"])) return [];
    const heading = entry["heading"];
    return [
      typeof heading === "string" ? { heading, paragraphs: entry["paragraphs"] } : { paragraphs: entry["paragraphs"] },
    ];
  });
}

function readThumbnail(value: unknown): Thumbnail | null {
  return thumbnails.find((name) => name === value) ?? null;
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(new Date(value).getTime());
}

function readItem(value: unknown): SavedItem | null {
  if (!isRecord(value)) return null;
  const { id, title, source, url, description, savedAt, deletedAt, categories } = value;
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof source !== "string" ||
    typeof url !== "string" ||
    typeof description !== "string" ||
    !isTimestamp(savedAt) ||
    !isStrings(categories)
  ) {
    return null;
  }
  return {
    id,
    title,
    source,
    url,
    description,
    image: readThumbnail(value["image"]),
    savedAt,
    deletedAt: isTimestamp(deletedAt) ? deletedAt : null,
    categories,
    sections: readSections(value["sections"]),
  };
}

function readCategory(value: unknown): Category | null {
  if (!isRecord(value) || typeof value["id"] !== "string" || typeof value["name"] !== "string") return null;
  return { id: value["id"], name: value["name"] };
}

function purge(state: ReadingState, now: number): ReadingState {
  const items = state.items.filter((item) => item.deletedAt === null || now - item.deletedAt < keepDeleted);
  return items.length === state.items.length ? state : { ...state, items };
}

function load(): ReadingState {
  const now = Date.now();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (isRecord(stored) && Array.isArray(stored["items"]) && Array.isArray(stored["categories"])) {
      const settings = isRecord(stored["settings"]) ? stored["settings"] : {};
      return purge(
        {
          items: stored["items"].map(readItem).filter((item) => item !== null),
          categories: stored["categories"].map(readCategory).filter((category) => category !== null),
          settings: {
            showThumbnails:
              typeof settings["showThumbnails"] === "boolean"
                ? settings["showThumbnails"]
                : defaultSettings.showThumbnails,
            sync: typeof settings["sync"] === "boolean" ? settings["sync"] : defaultSettings.sync,
            theme: themeSettings.find((theme) => theme === settings["theme"]) ?? defaultSettings.theme,
          },
        },
        now,
      );
    }
  } catch {
    // Storage is unavailable or holds something else: start from the sample library.
  }
  return { items: seedItems(now), categories: seedCategories, settings: defaultSettings };
}

let state: ReadingState | null = null;
const listeners = new Set<() => void>();

function current(): ReadingState {
  state ??= load();
  return state;
}

function commit(next: ReadingState): void {
  state = next;
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // Keep working in memory when storage is full or blocked.
  }
  for (const listener of listeners) listener();
}

function update(change: (state: ReadingState) => ReadingState): void {
  const before = current();
  const next = change(before);
  if (next !== before) commit(next);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent): void => {
    if (event.key !== null && event.key !== storageKey) return;
    state = load();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useReadingState(): ReadingState {
  return useSyncExternalStore(subscribe, current, current);
}

function mapItems(ids: readonly string[], change: (item: SavedItem) => SavedItem): void {
  const set = new Set(ids);
  update((previous) => ({
    ...previous,
    items: previous.items.map((item) => (set.has(item.id) ? change(item) : item)),
  }));
}

export function deleteItems(ids: readonly string[]): void {
  const now = Date.now();
  mapItems(ids, (item) => (item.deletedAt === null ? { ...item, deletedAt: now } : item));
}

export function restoreItems(ids: readonly string[]): void {
  mapItems(ids, (item) => ({ ...item, deletedAt: null }));
}

export function purgeItems(ids: readonly string[]): void {
  const set = new Set(ids);
  update((previous) => ({
    ...previous,
    items: previous.items.filter((item) => item.deletedAt === null || !set.has(item.id)),
  }));
}

export function addToCategory(ids: readonly string[], category: string): void {
  mapItems(ids, (item) =>
    item.categories.includes(category) ? item : { ...item, categories: [...item.categories, category] },
  );
}

export function removeFromCategory(ids: readonly string[], category: string): void {
  mapItems(ids, (item) => ({ ...item, categories: item.categories.filter((entry) => entry !== category) }));
}

export function createCategory(name: string): Category {
  const category = { id: `category-${crypto.randomUUID()}`, name: name.trim() };
  update((previous) => ({ ...previous, categories: [...previous.categories, category] }));
  return category;
}

export function renameCategory(id: string, name: string): void {
  update((previous) => ({
    ...previous,
    categories: previous.categories.map((category) =>
      category.id === id ? { ...category, name: name.trim() } : category,
    ),
  }));
}

export function deleteCategory(id: string): void {
  update((previous) => ({
    ...previous,
    categories: previous.categories.filter((category) => category.id !== id),
    items: previous.items.map((item) =>
      item.categories.includes(id) ? { ...item, categories: item.categories.filter((entry) => entry !== id) } : item,
    ),
  }));
}

export interface NewItem {
  readonly title: string;
  readonly url: string;
  readonly source: string;
  readonly description: string;
  readonly image: Thumbnail | null;
  readonly category: string | null;
}

export function addItem(entry: NewItem): SavedItem {
  const item: SavedItem = {
    id: `item-${crypto.randomUUID()}`,
    title: entry.title.trim(),
    url: entry.url.trim(),
    source: entry.source.trim(),
    description: entry.description.trim(),
    image: entry.image,
    savedAt: Date.now(),
    deletedAt: null,
    categories: entry.category ? [entry.category] : [],
    sections: [],
  };
  update((previous) => ({ ...previous, items: [item, ...previous.items] }));
  return item;
}

export function changeSettings(change: Partial<Settings>): void {
  update((previous) => ({ ...previous, settings: { ...previous.settings, ...change } }));
}

export function emptyRecentlyDeleted(): void {
  update((previous) => ({ ...previous, items: previous.items.filter((item) => item.deletedAt === null) }));
}

/** Removes items that have stayed in Recently deleted past the limit. */
export function purgeExpired(): void {
  update((previous) => purge(previous, Date.now()));
}
