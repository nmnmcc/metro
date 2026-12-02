import { useSyncExternalStore } from "react";

import { findTopic, topics } from "./content/catalog.js";
import type { Topic } from "./content/catalog.js";

interface Store<T> {
  get: () => T;
  set: (next: T | ((current: T) => T)) => void;
  subscribe: (listener: () => void) => () => void;
}

function readStorage<T>(key: string, parse: (value: unknown) => T | undefined, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return parse(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

function createStore<T>(initial: T, persistKey?: string): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      value = isUpdater(next) ? next(value) : next;
      if (persistKey) {
        try {
          localStorage.setItem(persistKey, JSON.stringify(value));
        } catch {
          // Storage can be full or blocked; the value still lasts for this session.
        }
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function isUpdater<T>(value: T | ((current: T) => T)): value is (current: T) => T {
  return typeof value === "function";
}

function field(value: object, key: string): unknown {
  return Reflect.get(value, key);
}

function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

// Reading preferences (Settings > Options and the reader's Text size flyout).

export type TextSize = "small" | "medium" | "large" | "extra-large";
export const textSizes: readonly { value: TextSize; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "extra-large", label: "Extra large" },
];

export function isTextSize(value: unknown): value is TextSize {
  return textSizes.some((size) => size.value === value);
}

export type ThemeSetting = "system" | "light" | "dark";
export const themeSettings: readonly { value: ThemeSetting; label: string }[] = [
  { value: "system", label: "Use system setting" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function isThemeSetting(value: unknown): value is ThemeSetting {
  return themeSettings.some((theme) => theme.value === value);
}

export interface Preferences {
  readonly textSize: TextSize;
  readonly showImages: boolean;
  readonly theme: ThemeSetting;
}

const defaultPreferences: Preferences = { textSize: "medium", showImages: true, theme: "system" };

function parsePreferences(value: unknown): Preferences | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const size = field(value, "textSize");
  const images = field(value, "showImages");
  const textSize = isTextSize(size) ? size : defaultPreferences.textSize;
  const showImages = typeof images === "boolean" ? images : defaultPreferences.showImages;
  const stored = field(value, "theme");
  const theme = isThemeSetting(stored) ? stored : defaultPreferences.theme;
  return { textSize, showImages, theme };
}

const preferencesKey = "metro-news-preferences";
const preferences = createStore(readStorage(preferencesKey, parsePreferences, defaultPreferences), preferencesKey);

export function usePreferences(): Preferences {
  return useStore(preferences);
}

export function setTextSize(textSize: TextSize): void {
  preferences.set((current) => ({ ...current, textSize }));
}

export function setTheme(theme: ThemeSetting): void {
  preferences.set((current) => ({ ...current, theme }));
}

export function setShowImages(showImages: boolean): void {
  preferences.set((current) => ({ ...current, showImages }));
}

// My News: the sections the user added, in order.

export interface MyTopic {
  readonly id: string;
  readonly name: string;
  readonly keywords: readonly string[];
}

const defaultTopics: readonly MyTopic[] = ["space", "markets", "transit"]
  .map((id) => findTopic(id))
  .filter((topic): topic is Topic => topic !== undefined)
  .map(({ id, name, keywords }) => ({ id, name, keywords }));

function parseTopics(value: unknown): readonly MyTopic[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null) return [];
    const id = field(item, "id");
    const name = field(item, "name");
    const keywords = field(item, "keywords");
    if (typeof id !== "string" || typeof name !== "string" || !Array.isArray(keywords)) return [];
    return [{ id, name, keywords: keywords.filter((word: unknown): word is string => typeof word === "string") }];
  });
}

const topicsKey = "metro-news-my-topics";
const myTopics = createStore(readStorage(topicsKey, parseTopics, defaultTopics), topicsKey);

export function useMyTopics(): readonly MyTopic[] {
  return useStore(myTopics);
}

function slug(text: string): string {
  return (
    text
      .toLocaleLowerCase("en")
      .replaceAll(/[^\p{L}\p{N}]+/gu, "-")
      .replaceAll(/^-|-$/gu, "")
      .slice(0, 48) || "topic"
  );
}

/** Adds a topic by name: a known topic keeps its keywords, anything else searches for its own words. */
export function addMyTopic(name: string): MyTopic | undefined {
  const trimmed = name.trim().replaceAll(/\s+/gu, " ").slice(0, 60);
  if (!trimmed) return undefined;
  const normalized = trimmed.toLocaleLowerCase("en");
  const known = topics.find((topic) => topic.name.toLocaleLowerCase("en") === normalized);
  const currentTopics = myTopics.get();
  const existing = currentTopics.find((topic) =>
    known ? topic.id === known.id : topic.name.toLocaleLowerCase("en") === normalized,
  );
  if (existing) return existing;
  const base = `custom-${slug(trimmed)}`;
  let id = base;
  for (let suffix = 2; currentTopics.some((topic) => topic.id === id); suffix += 1) {
    id = `${base}-${suffix}`;
  }
  const topic: MyTopic = known
    ? { id: known.id, name: known.name, keywords: known.keywords }
    : { id, name: trimmed, keywords: [] };
  myTopics.set((current) => [...current, topic]);
  return topic;
}

export function removeMyTopic(id: string): void {
  myTopics.set((current) => current.filter((topic) => topic.id !== id));
}

export function moveMyTopic(id: string, offset: -1 | 1): void {
  myTopics.set((current) => {
    const index = current.findIndex((topic) => topic.id === id);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= current.length) return current;
    const next = [...current];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    return next;
  });
}

// Reading list: articles saved from the reader.

function parseIds(value: unknown): readonly string[] | undefined {
  return Array.isArray(value) ? value.filter((id: unknown): id is string => typeof id === "string") : undefined;
}

const readingListKey = "metro-news-reading-list";
const readingList = createStore(readStorage(readingListKey, parseIds, []), readingListKey);

export function useReadingList(): readonly string[] {
  return useStore(readingList);
}

export function toggleReadingList(id: string): boolean {
  const saved = readingList.get().includes(id);
  readingList.set((current) => (saved ? current.filter((item) => item !== id) : [id, ...current]));
  return !saved;
}

// The edition: when it was last downloaded, and whether a download is running.

export interface Edition {
  readonly loading: boolean;
  /** When the current content was fetched (ms since the epoch). */
  readonly updatedAt: number;
  /** Increases on each refresh so lists can play their content transition. */
  readonly version: number;
}

/** The sample articles have fixed publication times throughout the session. */
export const editionPublishedAt = Date.now();
const edition = createStore<Edition>({ loading: true, updatedAt: editionPublishedAt, version: 0 });
let pending: ReturnType<typeof setTimeout> | undefined;

/** Fetches the edition again. The sample content is local, so this only simulates the network wait. */
export function refreshEdition(delay = 1200): void {
  clearTimeout(pending);
  edition.set((current) => ({ ...current, loading: true }));
  pending = setTimeout(() => {
    edition.set((current) => ({ loading: false, updatedAt: Date.now(), version: current.version + 1 }));
  }, delay);
}

export function useEdition(): Edition {
  return useStore(edition);
}

// Settings charm: which of the app's settings panes is open.

export type SettingsPaneName = "options" | "about" | "privacy";

const settingsPane = createStore<SettingsPaneName | null>(null);

export function useSettingsPane(): SettingsPaneName | null {
  return useStore(settingsPane);
}

export function openSettingsPane(name: SettingsPaneName | null): void {
  settingsPane.set(name);
}
