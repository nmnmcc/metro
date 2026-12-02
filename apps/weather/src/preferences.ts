import { useSyncExternalStore } from "react";

import { cityById } from "./cities.js";
import type { Unit } from "./units.js";

export type ThemeChoice = "system" | "light" | "dark";

export interface Preferences {
  readonly unit: Unit;
  /** The place shown on Home. */
  readonly home: string;
  /** Favorite places, in the order shown in Places. */
  readonly favorites: readonly string[];
  /** Use the device location for Home when the browser allows it. */
  readonly autoDetect: boolean;
  /** Light, dark, or follow the system. */
  readonly theme: ThemeChoice;
}

const key = "metro-weather-preferences";

const defaults: Preferences = {
  unit: "F",
  home: "seattle",
  favorites: ["new-york", "london", "tokyo", "sydney", "reykjavik", "cairo", "rio", "singapore", "denver"],
  autoDetect: false,
  theme: "system",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parse(raw: string | null): Preferences {
  if (!raw) return defaults;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return defaults;
    const record = value;
    const home = typeof record["home"] === "string" && cityById(record["home"]) ? record["home"] : defaults.home;
    const favorites: readonly unknown[] = Array.isArray(record["favorites"]) ? record["favorites"] : defaults.favorites;
    return {
      unit: record["unit"] === "C" ? "C" : "F",
      home,
      favorites: [
        ...new Set(
          favorites.filter((id): id is string => typeof id === "string" && cityById(id) !== undefined && id !== home),
        ),
      ],
      autoDetect: record["autoDetect"] === true,
      theme: record["theme"] === "light" || record["theme"] === "dark" ? record["theme"] : "system",
    };
  } catch {
    return defaults;
  }
}

function read(): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

let current: Preferences = parse(read());
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function onStorage(event: StorageEvent): void {
  if (event.key !== key && event.key !== null) return;
  current = parse(event.key === null ? read() : event.newValue);
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function updatePreferences(change: (value: Preferences) => Preferences): void {
  current = change(current);
  try {
    localStorage.setItem(key, JSON.stringify(current));
  } catch {
    // Private windows can refuse storage; the choice still applies for this session.
  }
  emit();
}

export function readPreferences(): Preferences {
  return current;
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, readPreferences, () => defaults);
}

export function setUnit(unit: Unit): void {
  updatePreferences((value) => ({ ...value, unit }));
}

export function setHome(id: string, { automatic = false }: { automatic?: boolean } = {}): void {
  updatePreferences((value) => {
    if (automatic && !value.autoDetect) return value;
    return {
      ...value,
      home: id,
      favorites: value.home === id ? value.favorites : [value.home, ...value.favorites.filter((f) => f !== id)],
      autoDetect: automatic,
    };
  });
}

export function addFavorite(id: string): void {
  updatePreferences((value) =>
    value.home === id || value.favorites.includes(id) ? value : { ...value, favorites: [...value.favorites, id] },
  );
}

export function removeFavorites(ids: readonly string[]): void {
  updatePreferences((value) => ({ ...value, favorites: value.favorites.filter((id) => !ids.includes(id)) }));
}

export function setTheme(theme: ThemeChoice): void {
  updatePreferences((value) => ({ ...value, theme }));
}

export function setAutoDetect(autoDetect: boolean): void {
  updatePreferences((value) => ({ ...value, autoDetect }));
}
